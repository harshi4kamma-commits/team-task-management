import { createApp } from './app.js';
import { env } from './config/env.js';
import './db/index.js'; // initialize the database / run schema on boot

const app = createApp();

app.listen(env.PORT, () => {
  console.log(`API listening on http://localhost:${env.PORT} (${env.NODE_ENV})`);
});
