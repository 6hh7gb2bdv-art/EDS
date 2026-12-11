PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS media_assets (
  id TEXT PRIMARY KEY,
  owner_id TEXT NOT NULL,
  asset_type TEXT NOT NULL CHECK (asset_type IN ('source_video', 'source_audio', 'rendered_video', 'thumbnail')),
  original_filename TEXT NOT NULL,
  object_key TEXT NOT NULL UNIQUE,
  mime_type TEXT NOT NULL,
  byte_size INTEGER NOT NULL CHECK (byte_size >= 0),
  checksum_sha256 TEXT,
  status TEXT NOT NULL DEFAULT 'selected'
    CHECK (status IN ('selected', 'uploading', 'uploaded', 'analyzing', 'ready', 'failed', 'deleting')),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_media_assets_owner_created
  ON media_assets(owner_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_media_assets_status
  ON media_assets(status);

CREATE TABLE IF NOT EXISTS upload_sessions (
  id TEXT PRIMARY KEY,
  asset_id TEXT NOT NULL REFERENCES media_assets(id) ON DELETE CASCADE,
  owner_id TEXT NOT NULL,
  upload_mode TEXT NOT NULL CHECK (upload_mode IN ('single', 'multipart')),
  provider_upload_id TEXT,
  expected_bytes INTEGER NOT NULL CHECK (expected_bytes > 0),
  expected_mime_type TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'created'
    CHECK (status IN ('created', 'uploading', 'completed', 'aborted', 'expired', 'failed')),
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_upload_sessions_owner_status
  ON upload_sessions(owner_id, status);

CREATE INDEX IF NOT EXISTS idx_upload_sessions_expiry
  ON upload_sessions(expires_at);

CREATE TABLE IF NOT EXISTS audit_events (
  id TEXT PRIMARY KEY,
  actor_id TEXT NOT NULL,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  details_json TEXT,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_audit_events_entity
  ON audit_events(entity_type, entity_id, created_at DESC);

CREATE TABLE IF NOT EXISTS upload_parts (
  upload_session_id TEXT NOT NULL REFERENCES upload_sessions(id) ON DELETE CASCADE,
  part_number INTEGER NOT NULL CHECK (part_number BETWEEN 1 AND 10000),
  etag TEXT NOT NULL,
  byte_size INTEGER NOT NULL CHECK (byte_size > 0),
  updated_at TEXT NOT NULL,
  PRIMARY KEY (upload_session_id, part_number)
);

CREATE INDEX IF NOT EXISTS idx_upload_parts_session
  ON upload_parts(upload_session_id, part_number);
