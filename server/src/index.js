import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { getSystemInstructionTokenEstimate } from './config/systemPrompt.js';
import { migrate } from './db/migrate.js';
import { getDatabaseSslConfig, testDbConnection } from './db/postgres.js';
import { startSessionCleanup } from './db/sessionCleanup.js';
import chatRouter from './routes/chat.js';
import { warmGeminiCache } from './services/geminiCache.js';
import {
  createCorsOriginDelegate,
  parseCorsOrigins,
} from './utils/corsOrigins.js';
import { validateEnv } from './utils/validateEnv.js';
import errorHandler from './utils/errorHandler.js';

try {
  validateEnv();
} catch (err) {
  console.error(err.message);
  process.exit(1);
}

const app = express();
const PORT = process.env.PORT;
const allowedOrigins = parseCorsOrigins();
const isProduction = process.env.NODE_ENV === 'production';

// Required behind Railway/Render/Nginx so express-rate-limit sees real client IPs.
if (
  process.env.TRUST_PROXY === 'true' ||
  process.env.TRUST_PROXY === '1' ||
  isProduction
) {
  app.set('trust proxy', 1);
}

app.use(
  helmet({
    // Embed widget may call this API cross-origin from vanimoftz.com.pg.
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  }),
);

app.use(
  cors({
    origin: createCorsOriginDelegate(allowedOrigins),
    methods: ['GET', 'POST', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'X-Session-ID'],
    maxAge: 86400,
  }),
);

app.use(express.json({ limit: '32kb' }));

app.get('/health', async (_req, res) => {
  try {
    await testDbConnection();
    return res.status(200).json({
      status: 'ok',
      db: 'connected',
      dbSsl: Boolean(getDatabaseSslConfig()),
      timestamp: new Date(),
    });
  } catch {
    return res.status(503).json({
      status: 'error',
      db: 'disconnected',
      dbSsl: Boolean(getDatabaseSslConfig()),
      timestamp: new Date(),
    });
  }
});

app.use('/api', chatRouter);

app.use((req, res) => {
  res.status(404).json({ error: 'Not found' });
});

app.use(errorHandler);

async function start() {
  try {
    await testDbConnection();
    const ssl = getDatabaseSslConfig();
    console.log(
      `Database connection verified (ssl=${Boolean(ssl)}${
        ssl ? `, rejectUnauthorized=${ssl.rejectUnauthorized}` : ''
      })`,
    );
    console.log(`CORS allowlist: ${allowedOrigins.join(', ')}`);

    await migrate();
    startSessionCleanup();

    const systemTokensEst = getSystemInstructionTokenEstimate();
    console.log(`Compact system instruction estimate: ~${systemTokensEst} tokens`);
    await warmGeminiCache();

    app.listen(PORT, () => {
      console.log(`Server listening on port ${PORT}`);
      if (isProduction) {
        console.log(
          'Production mode: ensure this process is reached only via HTTPS (reverse proxy / platform TLS).',
        );
      }
    });
  } catch (err) {
    console.error('Failed to start server:', err);
    process.exit(1);
  }
}

start();
