import { useCallback, useEffect, useState } from 'react';
import { createServerSession } from '../services/api';
import {
  SESSION_ERROR_MESSAGE,
  messageForChatFailure,
} from '../utils/chatErrors';

const SESSION_STORAGE_KEY = 'vanimo_anon_session';

/**
 * Provides a server-issued anonymous session ID cached in localStorage.
 * Does not call the API until `enabled` is true (widget first opened).
 * @param {{ enabled?: boolean }} [options]
 * @returns {{
 *   sessionId: string | null,
 *   isSessionReady: boolean,
 *   sessionError: string | null,
 *   startNewSession: () => Promise<string>,
 * }}
 */
export function useChatSession({ enabled = true } = {}) {
  const [sessionId, setSessionId] = useState(null);
  const [isSessionReady, setIsSessionReady] = useState(false);
  const [sessionError, setSessionError] = useState(null);

  const ensureSession = useCallback(async ({ forceNew = false } = {}) => {
    setSessionError(null);
    if (!forceNew) {
      setIsSessionReady(false);
    }

    try {
      if (!forceNew) {
        const existing = localStorage.getItem(SESSION_STORAGE_KEY)?.trim();
        if (existing) {
          setSessionId(existing);
          setIsSessionReady(true);
          return existing;
        }
      } else {
        localStorage.removeItem(SESSION_STORAGE_KEY);
      }

      const nextId = await createServerSession();
      localStorage.setItem(SESSION_STORAGE_KEY, nextId);
      setSessionId(nextId);
      setIsSessionReady(true);
      return nextId;
    } catch (err) {
      console.error('[useChatSession] Failed to obtain session:', err);
      setSessionId(null);
      setIsSessionReady(false);
      setSessionError(
        err?.status === 429 || err?.status === 503 || err?.isNetwork
          ? messageForChatFailure({
              status: err?.status,
              error: err?.message,
              isNetwork: Boolean(err?.isNetwork),
            })
          : SESSION_ERROR_MESSAGE,
      );
      throw err;
    }
  }, []);

  useEffect(() => {
    if (!enabled) {
      return undefined;
    }

    ensureSession().catch(() => {
      // Error state is already set in ensureSession.
    });
  }, [enabled, ensureSession]);

  const startNewSession = useCallback(async () => {
    return ensureSession({ forceNew: true });
  }, [ensureSession]);

  return {
    sessionId,
    isSessionReady,
    sessionError,
    startNewSession,
  };
}

export default useChatSession;
