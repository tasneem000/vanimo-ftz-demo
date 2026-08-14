const BASE_URL = process.env.API_BASE_URL || 'http://localhost:5000';
const PROMPT = 'What investment opportunities are available in Vanimo?';

function logSection(title) {
  console.log(`\n=== ${title} ===`);
}

async function createSession() {
  logSection('POST /api/session');

  const response = await fetch(`${BASE_URL}/api/session`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
  });

  const body = await response.json().catch(() => null);

  console.log('Status:', response.status, response.statusText);
  console.log('Body:', JSON.stringify(body, null, 2));

  if (!response.ok || !body?.success || typeof body.sessionId !== 'string') {
    throw new Error('POST /api/session did not return a sessionId');
  }

  return body.sessionId;
}

async function postChat(sessionId) {
  logSection('POST /api/chat');

  const response = await fetch(`${BASE_URL}/api/chat`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Session-ID': sessionId,
    },
    body: JSON.stringify({ prompt: PROMPT }),
  });

  const body = await response.json().catch(() => null);

  console.log('Status:', response.status, response.statusText);
  console.log('Body:', JSON.stringify(body, null, 2));

  if (!response.ok || !body?.success || typeof body.reply !== 'string') {
    throw new Error('POST /api/chat did not return a successful AI reply');
  }

  console.log('\nAI reply:\n', body.reply);

  if (body.cached !== undefined || body.usage !== undefined) {
    throw new Error(
      'POST /api/chat must not expose cached/usage to the client (those stay in server logs)',
    );
  }

  return { reply: body.reply };
}

async function getHistory(sessionId) {
  logSection('GET /api/chat/history');

  const response = await fetch(`${BASE_URL}/api/chat/history`, {
    method: 'GET',
    headers: {
      'X-Session-ID': sessionId,
    },
  });

  const body = await response.json().catch(() => null);

  console.log('Status:', response.status, response.statusText);
  console.log('History count:', Array.isArray(body?.history) ? body.history.length : 0);
  console.log('Body:', JSON.stringify(body, null, 2));

  if (!response.ok || !body?.success || !Array.isArray(body.history)) {
    throw new Error('GET /api/chat/history did not return a message list');
  }

  const leaked = body.history.some(
    (row) =>
      row &&
      Object.prototype.hasOwnProperty.call(row, 'metadata'),
  );
  if (leaked) {
    throw new Error('GET /api/chat/history must not include message metadata');
  }

  return body.history;
}

async function assertUnknownSessionRejected() {
  logSection('POST /api/chat with forged session (expect 401)');

  const response = await fetch(`${BASE_URL}/api/chat`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Session-ID': 'anon_forged_not_in_database',
    },
    body: JSON.stringify({ prompt: PROMPT }),
  });

  const body = await response.json().catch(() => null);
  console.log('Status:', response.status, response.statusText);
  console.log('Body:', JSON.stringify(body, null, 2));

  if (response.status !== 401 || body?.success !== false) {
    throw new Error('Forged session should be rejected with 401');
  }

  console.log('Forged session correctly rejected.');
}

async function assertUnknownHistoryRejected() {
  logSection('GET /api/chat/history with forged session (expect 401)');

  const response = await fetch(`${BASE_URL}/api/chat/history`, {
    method: 'GET',
    headers: {
      'X-Session-ID': 'anon_forged_not_in_database',
    },
  });

  const body = await response.json().catch(() => null);
  console.log('Status:', response.status, response.statusText);
  console.log('Body:', JSON.stringify(body, null, 2));

  if (response.status !== 401 || body?.success !== false) {
    throw new Error('Forged history session should be rejected with 401');
  }

  console.log('Forged history session correctly rejected.');
}

function confirmPersistence(sessionId, history, reply) {
  logSection('PostgreSQL persistence check');

  const userMessage = history.find(
    (row) => row.role === 'user' && row.content === PROMPT,
  );
  const assistantMessage = history.find(
    (row) => row.role === 'assistant' && row.content === reply,
  );

  console.log('Session ID:', sessionId);
  console.log('User message persisted:', Boolean(userMessage));
  console.log('Assistant message persisted:', Boolean(assistantMessage));

  if (userMessage) {
    console.log('User row:', {
      id: userMessage.id,
      role: userMessage.role,
      created_at: userMessage.created_at,
    });
  }

  if (assistantMessage) {
    console.log('Assistant row:', {
      id: assistantMessage.id,
      role: assistantMessage.role,
      created_at: assistantMessage.created_at,
    });
  }

  if (!userMessage || !assistantMessage) {
    throw new Error(
      'History is missing the expected user and/or assistant message for this session',
    );
  }

  const userIndex = history.findIndex(
    (row) => row.role === 'user' && row.content === PROMPT,
  );
  const assistantIndex = history.findIndex(
    (row) => row.role === 'assistant' && row.content === reply,
  );
  if (userIndex > assistantIndex) {
    throw new Error(
      'History is out of order: user message must come before the assistant reply',
    );
  }

  console.log('\nPersistence confirmed: both user and assistant messages are stored.');
}

async function main() {
  console.log(`Testing chat API at ${BASE_URL}`);

  await assertUnknownSessionRejected();
  await assertUnknownHistoryRejected();

  const sessionId = await createSession();
  console.log(`Using server-issued X-Session-ID: ${sessionId}`);

  const { reply } = await postChat(sessionId);
  const history = await getHistory(sessionId);
  confirmPersistence(sessionId, history, reply);

  console.log('\nAPI smoke test passed.');
}

main().catch((err) => {
  console.error('\nAPI smoke test failed:', err.message);
  process.exit(1);
});
