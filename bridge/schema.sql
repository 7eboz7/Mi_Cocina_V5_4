CREATE TABLE IF NOT EXISTS transfers (
  id TEXT PRIMARY KEY,
  batch_id TEXT NOT NULL UNIQUE,
  payload TEXT NOT NULL,
  created_at TEXT NOT NULL,
  acknowledged_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_transfers_pending ON transfers(acknowledged_at, created_at);
