import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { initDB, listLeads, countLeads, getLead, updateLead, getMessages, getStats } from './db/db.js';
import { handleIncomingMessage } from './bot/webhook.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(express.json());
app.use(express.static(path.join(__dirname, '..')));

// Initialize database on startup
await initDB();
console.log('✓ Database initialized');

//Endpoints

//  GET /api/leads - List leads with pagination and filters
//  Query params:
//  limit: number (default 10, max 100)
//  offset: number (default 0)
//  q: search query (matches name or email)
//  status: filter by status (new, contacted, qualified, closed)

app.get('/api/leads', (req, res) => {
  try {
    const limit = Math.min(parseInt(req.query.limit) || 10, 100);
    const offset = parseInt(req.query.offset) || 0;
    const q = req.query.q || '';
    const status = req.query.status || '';
    
    const leads = listLeads({ limit, offset, q, status });
    const total = countLeads({ q, status });
    
    res.json({
      data: leads,
      total,
      limit,
      offset
    });
  } catch (error) {
    console.error('Error listing leads:', error);
    res.status(500).json({ error: error.message });
  }
});

// GET /api/leads/:id - Get single lead with conversation history

app.get('/api/leads/:id', (req, res) => {
  try {
    const lead = getLead(req.params.id);
    
    if (!lead) {
      return res.status(404).json({ error: 'Lead not found' });
    }
    
    const messages = getMessages(req.params.id);
    
    res.json({
      ...lead,
      messages
    });
  } catch (error) {
    console.error('Error fetching lead:', error);
    res.status(500).json({ error: error.message });
  }
});

// PATCH /api/leads/:id - Update lead status or notes
// Body: { status?: string, notes?: string }

app.patch('/api/leads/:id', (req, res) => {
  try {
    const { status, notes } = req.body;
    const updates = {};
    
    if (status) updates.status = status;// Validate status value
    if (status && !['new', 'contacted', 'qualified', 'closed'].includes(status)) {
      return res.status(400).json({ error: 'Invalid status value' });
    }
    if (notes) updates.notes = notes;
    
    if (Object.keys(updates).length === 0) {
      return res.status(400).json({ error: 'No fields to update' });
    }
    
    updateLead(req.params.id, updates);
    const lead = getLead(req.params.id);
    
    res.json(lead);
  } catch (error) {
    console.error('Error updating lead:', error);
    res.status(500).json({ error: error.message });
  }
});

//GET /api/stats - Get counts by status

app.get('/api/stats', (req, res) => {
  try {
    const stats = getStats();
    res.json(stats);
  } catch (error) {
    console.error('Error fetching stats:', error);
    res.status(500).json({ error: error.message });
  }
});

// ============ Testing Endpoints ============

/**
 * POST /api/test/message - Simulate incoming WhatsApp message
 * Body: { phone: string, message: string }
 */
app.post('/api/test/message', async (req, res) => {
  try {
    const { phone, message } = req.body;
    
    if (!phone || !message) {
      return res.status(400).json({ error: 'Missing phone or message' });
    }
    
    const result = await handleIncomingMessage(phone, message);
    res.json(result);
  } catch (error) {
    console.error('Error processing message:', error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * GET /health - Health check
 */
app.get('/health', (req, res) => {
  res.json({ status: 'ok' });
});

const server = app.listen(PORT, () => {
  console.log(`🚀 Server running on http://localhost:${PORT}`);
});

server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    console.error(`Port ${PORT} is already in use. Please stop the existing server or set PORT to a different value.`);
  } else {
    console.error('Server error:', err);
  }
  process.exit(1);
});


