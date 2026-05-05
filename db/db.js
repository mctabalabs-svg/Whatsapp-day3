import initSqlJs from 'sql.js';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { v4 as uuidv4 } from 'uuid';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dbPath = path.join(__dirname, '..', 'crm.db');

let SQL = null;
let db = null;

export async function initDB() {
  SQL = await initSqlJs();
  
  if (fs.existsSync(dbPath)) {
    const buffer = fs.readFileSync(dbPath);
    db = new SQL.Database(buffer);
  } else {
    db = new SQL.Database();
  }

  const schemaPath = path.join(__dirname, 'schema.sql');
  const schema = fs.readFileSync(schemaPath, 'utf-8');
  const statements = schema.split(';').filter(stmt => stmt.trim());

  for (const statement of statements) {
    try {
      db.run(statement);
    } catch (err) {
      if (!err.message.includes('already exists')) {
        console.error('Error running schema statement:', err, statement);
      }
    }
  }
  
  saveDB();
  return db;
}

function saveDB() {
  const data = db.export();
  const buffer = Buffer.from(data);
  fs.writeFileSync(dbPath, buffer);
}

function getDB() {
  if (!db) throw new Error('Database not initialized. Call initDB() first.');
  return db;
}

// Lead operations
export function getOrCreateLead(waPhone, name = null) {
  const db = getDB();
  
  // Check if lead exists
  const result = db.exec(
    'SELECT id, name FROM leads WHERE wa_phone = ?',
    [waPhone]
  );
  
  if (result.length > 0 && result[0].values.length > 0) {
    return result[0].values[0];
  }
  
  // Create new lead
  const leadId = uuidv4();
  db.run(
    `INSERT INTO leads (id, wa_phone, name, status) VALUES (?, ?, ?, 'new')`,
    [leadId, waPhone, name || waPhone]
  );
  saveDB();
  
  return [leadId, name || waPhone];
}

export function getLead(leadId) {
  const db = getDB();
  const result = db.exec(
    'SELECT * FROM leads WHERE id = ?',
    [leadId]
  );
  
  if (result.length === 0 || result[0].values.length === 0) {
    return null;
  }
  
  const row = result[0].values[0];
  const columns = result[0].columns;
  const lead = {};
  for (let i = 0; i < columns.length; i++) {
    lead[columns[i]] = row[i];
  }
  
  return lead;
}

export function updateLead(leadId, updates) {
  const db = getDB();
  const fields = Object.keys(updates)
    .map(key => `${key} = ?`)
    .join(', ');
  const values = Object.values(updates);
  
  db.run(
    `UPDATE leads SET ${fields}, updated_at = datetime('now') WHERE id = ?`,
    [...values, leadId]
  );
  saveDB();
}

export function listLeads(options = {}) {
  const db = getDB();
  const { limit = 10, offset = 0, q = '', status = '' } = options;
  
  let query = 'SELECT * FROM leads WHERE 1=1';
  const params = [];
  
  if (status) {
    query += ' AND status = ?';
    params.push(status);
  }
  
  if (q) {
    query += ' AND (name LIKE ? OR email LIKE ?)';
    params.push(`%${q}%`, `%${q}%`);
  }
  
  query += ' ORDER BY created_at DESC LIMIT ? OFFSET ?';
  params.push(limit, offset);
  
  const result = db.exec(query, params);
  
  if (result.length === 0) {
    return [];
  }
  
  const rows = result[0].values;
  const columns = result[0].columns;
  
  return rows.map(row => {
    const lead = {};
    for (let i = 0; i < columns.length; i++) {
      lead[columns[i]] = row[i];
    }
    return lead;
  });
}

export function countLeads(options = {}) {
  const db = getDB();
  const { q = '', status = '' } = options;
  
  let query = 'SELECT COUNT(*) as count FROM leads WHERE 1=1';
  const params = [];
  
  if (status) {
    query += ' AND status = ?';
    params.push(status);
  }
  
  if (q) {
    query += ' AND (name LIKE ? OR email LIKE ?)';
    params.push(`%${q}%`, `%${q}%`);
  }
  
  const result = db.exec(query, params);
  
  if (result.length === 0) return 0;
  return result[0].values[0][0];
}

export function getStats() {
  const db = getDB();
  const result = db.exec(`
    SELECT status, COUNT(*) as count FROM leads GROUP BY status
  `);
  
  const stats = {
    new: 0,
    contacted: 0,
    qualified: 0,
    closed: 0
  };
  
  if (result.length > 0) {
    result[0].values.forEach(([status, count]) => {
      if (stats.hasOwnProperty(status)) {
        stats[status] = count;
      }
    });
  }
  
  return stats;
}

// Conversation operations
export function getOrCreateConversation(leadId) {
  const db = getDB();
  
  const result = db.exec(
    'SELECT id, state, data FROM conversations WHERE lead_id = ?',
    [leadId]
  );
  
  if (result.length > 0 && result[0].values.length > 0) {
    const row = result[0].values[0];
    return {
      id: row[0],
      state: row[1],
      data: row[2] ? JSON.parse(row[2]) : {}
    };
  }
  
  // Create new conversation
  const conversationId = uuidv4();
  db.run(
    `INSERT INTO conversations (id, lead_id, state, data) VALUES (?, ?, 'greeting', '{}')`,
    [conversationId, leadId]
  );
  saveDB();
  
  return {
    id: conversationId,
    state: 'greeting',
    data: {}
  };
}

export function updateConversation(conversationId, state, data) {
  const db = getDB();
  db.run(
    `UPDATE conversations SET state = ?, data = ?, updated_at = datetime('now') WHERE id = ?`,
    [state, JSON.stringify(data), conversationId]
  );
  saveDB();
}

// Message operations
export function saveMessage(leadId, direction, body) {
  const db = getDB();
  const messageId = uuidv4();
  
  db.run(
    `INSERT INTO messages (id, lead_id, direction, body) VALUES (?, ?, ?, ?)`,
    [messageId, leadId, direction, body]
  );
  saveDB();
  
  return messageId;
}

export function getMessages(leadId) {
  const db = getDB();
  const result = db.exec(
    'SELECT * FROM messages WHERE lead_id = ? ORDER BY created_at ASC',
    [leadId]
  );
  
  if (result.length === 0) {
    return [];
  }
  
  const rows = result[0].values;
  const columns = result[0].columns;
  
  return rows.map(row => {
    const msg = {};
    for (let i = 0; i < columns.length; i++) {
      msg[columns[i]] = row[i];
    }
    return msg;
  });
}
