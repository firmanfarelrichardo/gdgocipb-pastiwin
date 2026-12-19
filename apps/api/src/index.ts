import { createApp } from './app.js';
import { env } from './config/env.js';

const app = createApp({
  allowedOrigins: env.FRONTEND_ORIGINS,
});

app.listen(env.PORT, () => {
  console.log(`[temuinrekan-api] listening on http://localhost:${env.PORT}`);
});

