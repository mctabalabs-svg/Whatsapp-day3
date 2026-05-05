import {
  getOrCreateLead,
  getOrCreateConversation,
  updateConversation,
  saveMessage
} from '../db/db.js';
import { processMessage, getResponse } from './stateMachine.js';

/**
 * Handle incoming WhatsApp message
 * This is the bridge between the bot and CRM
 */
export async function handleIncomingMessage(waPhone, messageBody) {
  try {
    // Step 1: Get or create lead
    const leadRecord = getOrCreateLead(waPhone);
    const leadId = Array.isArray(leadRecord) ? leadRecord[0] : leadRecord.id;
    
    // Step 2: Load conversation state
    const conversation = getOrCreateConversation(leadId);
    const { id: conversationId, state, data } = conversation;
    
    // Step 3: Save inbound message
    saveMessage(leadId, 'inbound', messageBody);
    
    // Step 4: Process message through state machine
    const result = processMessage(state, messageBody, data);
    const { nextState, data: updatedData, response } = result;
    
    // Step 5: Save conversation state back
    updateConversation(conversationId, nextState, updatedData);
    
    // Step 6: Save outbound message
    saveMessage(leadId, 'outbound', response);
    
    return {
      leadId,
      conversationId,
      message: response,
      state: nextState
    };
  } catch (error) {
    console.error('Error handling incoming message:', error);
    throw error;
  }
}

/**
 * Send welcome greeting to new conversation
 */
export async function sendGreeting(waPhone) {
  const leadRecord = getOrCreateLead(waPhone);
  const leadId = Array.isArray(leadRecord) ? leadRecord[0] : leadRecord.id;
  
  const conversation = getOrCreateConversation(leadId);
  const response = getResponse('greeting', {});
  
  saveMessage(leadId, 'outbound', response);
  
  return {
    leadId,
    message: response
  };
}
