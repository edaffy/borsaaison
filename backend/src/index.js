import app from './app.js';
import { config } from './config/index.js';
import { startScheduler } from './jobs/scheduler.js';

const server = app.listen(config.port, () => {
  console.log(`BorsaAI API http://localhost:${config.port}`);
  startScheduler();
});

process.on('SIGTERM', () => server.close());
