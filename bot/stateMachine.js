// State machine for WhatsApp conversation flow
// States: greeting -> inquiry -> qualifier -> proposal -> closed

const states = {
  greeting: {
    response: 'Hello! 👋 Welcome to our service. What can I help you with today?',
    options: ['Sales inquiry', 'Support', 'Other'],
    next: 'inquiry'
  },
  inquiry: {
    response: (data) => `Great! You mentioned: ${data.inquiry || 'your inquiry'}.\n\nCan you provide more details?`,
    next: 'details'
  },
  details: {
    response: 'Thank you for the details. Let me check if we can help. Can I get your email?',
    next: 'contact'
  },
  contact: {
    response: 'Perfect! We\'ll review your inquiry and get back to you within 24 hours.',
    next: 'closed'
  },
  closed: {
    response: 'Thank you for reaching out! Is there anything else I can help with?',
    next: 'greeting'
  }
};

export function getResponse(state, data = {}) {
  const stateConfig = states[state];
  if (!stateConfig) return null;
  
  if (typeof stateConfig.response === 'function') {
    return stateConfig.response(data);
  }
  return stateConfig.response;
}

export function getNextState(state) {
  const stateConfig = states[state];
  return stateConfig ? stateConfig.next : null;
}

export function processMessage(currentState, message, data = {}) {
  // Simple message processing - advance state based on received message
  let nextState = currentState;
  let updatedData = { ...data };
  
  if (currentState === 'greeting' && message.length > 0) {
    updatedData.inquiry = message;
    nextState = 'inquiry';
  } else if (currentState === 'inquiry' && message.length > 0) {
    updatedData.details = message;
    nextState = 'details';
  } else if (currentState === 'details' && message.includes('@')) {
    updatedData.email = message;
    nextState = 'contact';
  } else if (currentState === 'contact') {
    nextState = 'closed';
  }
  
  return {
    nextState,
    data: updatedData,
    response: getResponse(nextState, updatedData)
  };
}
