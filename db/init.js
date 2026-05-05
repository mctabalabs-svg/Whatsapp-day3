//it initializes the SQLite database using sql.js, creates the leads table if it doesn't exist, and saves the database to a file. 
// It also handles loading an existing database if it already exists.
import initSqlJs from 'sql.js';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const SQL = await initSqlJs();
const dbPath = path.join(__dirname, '..', 'crm.db');

// Load existing database if exists
let db;
if (fs.existsSync(dbPath)) {
  const buffer = fs.readFileSync(dbPath);
  db = new SQL.Database(buffer);
} else {
  db = new SQL.Database();
}

// Read and execute schema
const schemaPath = path.join(__dirname, 'schema.sql');
const schema = fs.readFileSync(schemaPath, 'utf-8');

// Split by semicolon and execute each statement
const statements = schema.split(';').filter(stmt => stmt.trim());
for (const statement of statements) {
  try {
    db.run(statement);
  } catch (err) {
    // Ignore "already exists" errors
    if (!err.message.includes('already exists')) {
      console.error('Error executing:', statement, err);
    }
  }
}

// Save database to file
const data = db.export();
const buffer = Buffer.from(data);
fs.writeFileSync(dbPath, buffer);

console.log('✓ Database initialized at', dbPath);
db.close();
