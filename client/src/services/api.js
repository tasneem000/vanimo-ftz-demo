const API_BASE_URL = import.meta.env.VITE_API_BASE_URL;

/** @type {string | undefined} */
let runtimeApiBaseUrl;

/**
 * Override API base URL at runtime (from data-api-base-url on mount node).
 * @param {string} url
 */
export function setApiBaseUrl(url) {
  runtimeApiBaseUrl = url.replace(/\/$/, '');
}

function getApiBaseUrl() {
  return runtimeApiBaseUrl || API_BASE_URL;
}

/**
 * Parses a fetch Response body as JSON without throwing on empty bodies.
 * @param {Response} response
 * @returns {Promise<object | null>}
 */
async function parseJsonSafe(response) {
  try {
    return await response.json();
  } catch {
    return null;
  }
}

/**
 * Asks the backend to issue a new anonymous session ID.
 * @returns {Promise<string>}
 */
export async function createServerSession() {
  let response;
  try {
    response = await fetch(`${getApiBaseUrl()}/session`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
    });
  } catch {
    const err = new Error('Network error');
    err.status = 0;
    err.isNetwork = true;
    throw err;
  }

  const data = await parseJsonSafe(response);

  if (!response.ok || !data?.success || typeof data.sessionId !== 'string') {
    const err = new Error(
      data?.error ||
        `Session create failed with status ${response.status}`,
    );
    err.status = response.status;
    throw err;
  }

  return data.sessionId;
}

/**
 * Sends a chat prompt to the Vanimo FTZ backend.
 *
 * @param {string} prompt
 * @param {string} sessionId
 * @returns {Promise<{ success: boolean, reply?: string, error?: string, status?: number }>}
 */
export async function sendChatMessage(prompt, sessionId) {
  let response;
  try {
    response = await fetch(`${getApiBaseUrl()}/chat`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Session-ID': sessionId,
      },
      body: JSON.stringify({ prompt }),
    });
  } catch {
    return {
      success: false,
      error: 'Network error',
      status: 0,
      isNetwork: true,
    };
  }

  const data = await parseJsonSafe(response);

  if (!response.ok) {
    return {
      success: false,
      error:
        data?.error ||
        `Chat request failed with status ${response.status}`,
      status: response.status,
    };
  }

  return data ?? { success: false, error: 'Empty response from chat API' };
}

/**
 * Loads persisted messages for a chat session.
 *
 * @param {string} sessionId
 * @returns {Promise<Array<{ id?: string|number, role: string, content: string, created_at?: string }>>}
 */
export async function fetchChatHistory(sessionId) {
  let response;
  try {
    response = await fetch(`${getApiBaseUrl()}/chat/history`, {
      method: 'GET',
      headers: {
        'X-Session-ID': sessionId,
      },
    });
  } catch {
    const err = new Error('Network error');
    err.status = 0;
    err.isNetwork = true;
    throw err;
  }

  const data = await parseJsonSafe(response);

  if (!response.ok) {
    const err = new Error(
      data?.error ||
        `History request failed with status ${response.status}`,
    );
    err.status = response.status;
    throw err;
  }

  return Array.isArray(data?.history) ? data.history : [];
}
