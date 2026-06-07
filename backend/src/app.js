import express from 'express';
import cors from 'cors';
import bistRoutes from './routes/bist.js';
import usRoutes from './routes/us.js';
import congressRoutes from './routes/congress.js';
import watchlistRoutes from './routes/watchlist.js';
import notificationRoutes from './routes/notifications.js';
import { errorHandler } from './middleware/errorHandler.js';

const app = express();

app.use(cors());
app.use(express.json());

app.get('/health', (_req, res) => {
  res.json({ status: 'ok', app: 'BorsaAI API', version: '1.0.0' });
});

app.use('/api/bist', bistRoutes);
app.use('/api/us', usRoutes);
app.use('/api/congress', congressRoutes);
app.use('/api/watchlist', watchlistRoutes);
app.use('/api/notifications', notificationRoutes);

app.use(errorHandler);

export default app;
