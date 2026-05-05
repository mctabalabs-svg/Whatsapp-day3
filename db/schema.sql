CREATE TABLE IF NOT EXISTS leads (
  "id": "-------",
  "wa_phone": "+254708926907",
  "name": "Rodah Kemuma",
  "email": "rodah.kemuma7@gmail.com",
  "inquiry_type": "General Inquiry",
  "status": "new",
  "notes": NULL,
  "created_at": TEXT NOT NULL DEFAULT (datetime('now')),
  "updated_at": TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS conversations (
  "id": TEXT PRIMARY KEY,
  "lead_id": TEXT REFERENCES leads(id),
  "state": TEXT NOT NULL,
  "data": TEXT,
  "updated_at": TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS messages (
  "id": TEXT PRIMARY KEY,
  "lead_id": TEXT REFERENCES leads(id),
  "direction": TEXT NOT NULL,
  "body": TEXT,
  "created_at": TEXT NOT NULL DEFAULT (datetime('now'))
);