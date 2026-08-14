CREATE TABLE IF NOT EXISTS chat_sessions (
  session_id VARCHAR(64) PRIMARY KEY,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  last_active TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS chat_messages (
  id BIGSERIAL PRIMARY KEY,
  session_id VARCHAR(64) REFERENCES chat_sessions(session_id) ON DELETE CASCADE,
  role VARCHAR(20) NOT NULL, -- 'user' or 'assistant'
  content TEXT NOT NULL,
  metadata JSONB DEFAULT '{}',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_chat_messages_session
  ON chat_messages (session_id, created_at ASC);

CREATE INDEX IF NOT EXISTS idx_chat_sessions_last_active
  ON chat_sessions (last_active);

CREATE TABLE IF NOT EXISTS gemini_usage (
  id BIGSERIAL PRIMARY KEY,
  session_id VARCHAR(64) REFERENCES chat_sessions(session_id) ON DELETE CASCADE,
  message_id BIGINT REFERENCES chat_messages(id) ON DELETE CASCADE,
  cached BOOLEAN NOT NULL DEFAULT FALSE,
  prompt_token_count INTEGER,
  candidates_token_count INTEGER,
  cached_content_token_count INTEGER,
  thoughts_token_count INTEGER,
  total_token_count INTEGER,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_gemini_usage_created
  ON gemini_usage (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_gemini_usage_session
  ON gemini_usage (session_id);
