import express from 'express';
import cors from 'cors';
import { env } from './config/env';
import { errorHandler, notFoundHandler } from './middlewares/errorHandler';

import authRoutes from './routes/auth.routes';
import userRoutes from './routes/user.routes';
import articleRoutes from './routes/article.routes';
import marqueRoutes from './routes/marque.routes';
import produitRoutes from './routes/produit.routes';
import stockRoutes from './routes/stock.routes';
import venteRoutes from './routes/vente.routes';
import dashboardRoutes from './routes/dashboard.routes';

const app = express();

app.use(
  cors({
    origin: env.clientUrl,
    credentials: true,
  })
);
app.use(express.json({ limit: '1mb' }));

app.get('/api/health', (_req, res) => {
  res.json({ success: true, status: 'ok', time: new Date().toISOString() });
});

app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/articles', articleRoutes);
app.use('/api/marques', marqueRoutes);
app.use('/api/produits', produitRoutes);
app.use('/api/stock', stockRoutes);
app.use('/api/ventes', venteRoutes);
app.use('/api/dashboard', dashboardRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

export default app;
