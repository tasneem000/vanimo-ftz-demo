import { randomUUID } from 'node:crypto';
import { Router } from 'express';
import { query, withTransaction } from '../db/postgres.js';
import {
  GeminiServiceError,
  generateGeminiReply,
  SECRETARIAT_SERVICE_MESSAGE,
} from '../services/geminiService.js';
import rateLimiter from '../utils/rateLimiter.js';
import validateChatInput from '../utils/validateChatInput.js';

const router = Router();

const HISTORY_HARD_CAP = 200;

function readHistoryMaxMessages() {
  const parsed = Number(process.env.HISTORY_MAX_MESSAGES);
  if (Number.isFinite(parsed) && parsed > 0) {
    return Math.min(Math.floor(parsed), HISTORY_HARD_CAP);
  }
  return 50;
}

function toNullableInt(value) {
  const n = Number(value);
  return Number.isFinite(n) ? Math.trunc(n) : null;
}

function readSessionId(req) {
  const sessionId = req.headers['x-session-id'];
  return typeof sessionId === 'string' ? sessionId.trim() : '';
}

function readPrompt(req) {
  const prompt = req.body?.prompt;
  return typeof prompt === 'string' ? prompt.trim() : '';
}

/**
 * Touches last_active for an existing server-issued session.
 * @param {string} sessionId
 * @returns {Promise<boolean>}
 */
async function touchExistingSession(sessionId) {
  const { rowCount } = await query(
    `
      UPDATE chat_sessions
      SET last_active = CURRENT_TIMESTAMP
      WHERE session_id = $1
    `,
    [sessionId],
  );

  return rowCount > 0;
}

async function getRecentHistory(sessionId) {
  const { rows } = await query(
    `
      SELECT role, content
      FROM (
        SELECT role, content, created_at, id
        FROM chat_messages
        WHERE session_id = $1
        ORDER BY created_at DESC, id DESC
        LIMIT 10
      ) recent
      ORDER BY created_at ASC, id ASC
    `,
    [sessionId],
  );

  return rows;
}

/**
 * Persists a user prompt, assistant reply, and Gemini usage together.
 * If any insert fails, none of the rows are committed.
 */
async function insertChatTurn(sessionId, prompt, reply, geminiResult) {
  await withTransaction(async (client) => {
    await client.query(
      `
        INSERT INTO chat_messages (session_id, role, content)
        VALUES ($1, $2, $3)
      `,
      [sessionId, 'user', prompt],
    );
    const assistantInsert = await client.query(
      `
        INSERT INTO chat_messages (session_id, role, content)
        VALUES ($1, $2, $3)
        RETURNING id
      `,
      [sessionId, 'assistant', reply],
    );

    const messageId = assistantInsert.rows[0]?.id;
    const usage = geminiResult?.usage;

    await client.query(
      `
        INSERT INTO gemini_usage (
          session_id,
          message_id,
          cached,
          prompt_token_count,
          candidates_token_count,
          cached_content_token_count,
          thoughts_token_count,
          total_token_count
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
      `,
      [
        sessionId,
        messageId,
        Boolean(geminiResult?.cached),
        toNullableInt(usage?.promptTokenCount),
        toNullableInt(usage?.candidatesTokenCount),
        toNullableInt(usage?.cachedContentTokenCount),
        toNullableInt(usage?.thoughtsTokenCount),
        toNullableInt(usage?.totalTokenCount),
      ],
    );
  });
}

/**
 * Issues a new anonymous session ID from the server.
 * Clients must use this ID for subsequent chat / history calls.
 */
router.post('/session', rateLimiter, async (_req, res, next) => {
  try {
    const sessionId = `anon_${randomUUID()}`;

    await query(
      `
        INSERT INTO chat_sessions (session_id)
        VALUES ($1)
      `,
      [sessionId],
    );

    return res.status(201).json({
      success: true,
      sessionId,
    });
  } catch (err) {
    next(err);
  }
});

router.post('/chat', rateLimiter, validateChatInput, async (req, res, next) => {
  try {
    const sessionId = readSessionId(req);
    const prompt = readPrompt(req);

    if (!sessionId || !prompt) {
      return res.status(400).json({
        success: false,
        error: 'X-Session-ID header and prompt are required.',
      });
    }

    const sessionExists = await touchExistingSession(sessionId);
    if (!sessionExists) {
      return res.status(401).json({
        success: false,
        error: 'Invalid or unknown session. Call POST /api/session to start a new chat.',
      });
    }

    const history = await getRecentHistory(sessionId);

    let result;
    try {
      result = await generateGeminiReply(history, prompt);
    } catch (err) {
      if (err instanceof GeminiServiceError) {
        return res.status(err.status || 503).json({
          success: false,
          error: err.message || SECRETARIAT_SERVICE_MESSAGE,
        });
      }
      throw err;
    }

    const reply = result.text;

    // Persist only after a successful model reply (avoids orphan "fake" assistant rows).
    await insertChatTurn(sessionId, prompt, reply, result);

    return res.status(200).json({
      success: true,
      reply,
    });
  } catch (err) {
    next(err);
  }
});

router.get('/chat/history', rateLimiter, async (req, res, next) => {
  try {
    const sessionId = readSessionId(req);

    if (!sessionId) {
      return res.status(400).json({
        success: false,
        error: 'X-Session-ID header is required.',
      });
    }

    const sessionExists = await touchExistingSession(sessionId);
    if (!sessionExists) {
      return res.status(401).json({
        success: false,
        error: 'Invalid or unknown session. Call POST /api/session to start a new chat.',
      });
    }

    const limit = readHistoryMaxMessages();
    const { rows } = await query(
      `
        SELECT id, role, content, created_at
        FROM (
          SELECT id, role, content, created_at
          FROM chat_messages
          WHERE session_id = $1
          ORDER BY created_at DESC, id DESC
          LIMIT $2
        ) recent
        ORDER BY created_at ASC, id ASC
      `,
      [sessionId, limit],
    );

    return res.status(200).json({
      success: true,
      history: rows,
    });
  } catch (err) {
    next(err);
  }
});

export default router;
