import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import path from 'path';
import mongoose from 'mongoose';
import { env } from './config/env.js';
import { generalLimiter } from './middleware/rateLimit.js';
import { sanitizeNoSql } from './middleware/validate.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';

import authRoutes from './routes/authRoutes.js';
import settingsRoutes from './routes/settingsRoutes.js';
import categoryRoutes from './routes/categoryRoutes.js';
import vehicleRoutes from './routes/vehicleRoutes.js';
import productRoutes from './routes/productRoutes.js';
import uploadRoutes from './routes/uploadRoutes.js';
import orderRoutes from './routes/orderRoutes.js';
import enquiryRoutes from './routes/enquiryRoutes.js';
import quotationRoutes from './routes/quotationRoutes.js';
import reviewRoutes from './routes/reviewRoutes.js';
import adminRoutes from './routes/adminRoutes.js';
import panduRoutes from './pandu/pandu.routes.js';
import aboutRoutes from './routes/aboutRoutes.js';

export function createApp() {
  const app = express();

  app.set('trust proxy', 1);

  // Security headers
  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
      contentSecurityPolicy: false,
    })
  );

  // CORS allowlist (reject cleanly without throwing 500 error traces)
  const allowedOrigins = env.clientUrl.split(',').map((o) => o.trim()).filter(Boolean);
  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin || allowedOrigins.includes(origin) || !env.isProd) {
          callback(null, true);
        } else {
          callback(null, false);
        }
      },
      credentials: true,
    })
  );

  app.use(express.json({ limit: '2mb' }));
  app.use(express.urlencoded({ extended: true, limit: '2mb' }));
  app.use(sanitizeNoSql);

  if (env.nodeEnv !== 'test') {
    app.use(morgan(env.isProd ? 'combined' : 'dev'));
  }

  app.use('/api', generalLimiter);

  // Serve locally uploaded images (when Cloudinary isn't configured) with strict MIME sniffing protection
  app.use(
    '/uploads',
    express.static(path.resolve(process.cwd(), 'uploads'), {
      dotfiles: 'ignore',
      index: false,
      setHeaders: (res) => {
        res.setHeader('X-Content-Type-Options', 'nosniff');
      },
    })
  );

  // Health endpoint
  app.get('/api/v1/health', (_req, res) => {
    const dbState = mongoose.connection.readyState;
    res.json({
      success: true,
      status: 'ok',
      dbConnected: dbState === 1,
      timestamp: new Date().toISOString(),
    });
  });

  // API Routes
  app.use('/api/v1/auth', authRoutes);
  app.use('/api/v1/settings', settingsRoutes);
  app.use('/api/v1/categories', categoryRoutes);
  app.use('/api/v1/vehicles', vehicleRoutes);
  app.use('/api/v1/products', productRoutes);
  app.use('/api/v1/uploads', uploadRoutes);
  app.use('/api/v1/orders', orderRoutes);
  app.use('/api/v1/enquiries', enquiryRoutes);
  app.use('/api/v1/quotations', quotationRoutes);
  app.use('/api/v1/reviews', reviewRoutes);
  app.use('/api/v1/admin', adminRoutes);
  app.use('/api/v1/pandu', panduRoutes);
  app.use('/api/v1/about', aboutRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
