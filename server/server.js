const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const mongoose = require('mongoose');

const { env, validateEnv } = require('./config/env');
const connectDB = require('./config/db');
const authRoutes = require('./routes/authRoutes');
const eventRoutes = require('./routes/eventRoutes');
const registrationRoutes = require('./routes/registrationRoutes');
const { notFound, errorHandler } = require('./middleware/errorMiddleware');

const createApp = () => {
  const app = express();

  // Security headers
  app.use(helmet());

  // CORS configuration (explicit origin allowlist, no wildcards)
  const normalizeOrigin = (value) => value.trim().replace(/\/+$/, '');
  const allowedOrigins = env.clientOrigin
    .split(',')
    .map(normalizeOrigin)
    .filter((origin) => Boolean(origin) && origin !== '*');

  const corsOptions = {
    origin: (origin, callback) => {
      // Allow non-browser requests (no Origin header) such as health checks or curl
      if (!origin) {
        return callback(null, true);
      }

      if (allowedOrigins.includes(normalizeOrigin(origin))) {
        return callback(null, true);
      }

      return callback(null, false);
    },
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    credentials: true,
    optionsSuccessStatus: 204,
  };

  app.use(cors(corsOptions));
  app.options('*', cors(corsOptions));

  // Request parsing with safe payload limits
  app.use(express.json({ limit: '100kb' }));
  app.use(express.urlencoded({ extended: true, limit: '100kb' }));

  // HTTP request logging (disabled during automated tests)
  if (env.nodeEnv !== 'test') {
    app.use(morgan(env.nodeEnv === 'production' ? 'combined' : 'dev'));
  }

  // Health check endpoint
  app.get('/api/health', (_req, res) => {
    const dbReadyState = mongoose.connection.readyState;
    const dbStatusMap = {
      0: 'disconnected',
      1: 'connected',
      2: 'connecting',
      3: 'disconnecting',
    };

    res.status(200).json({
      success: true,
      message: 'College Event Management API is running.',
      environment: env.nodeEnv,
      database: dbStatusMap[dbReadyState] || 'unknown',
      timestamp: new Date().toISOString(),
    });
  });

  // API routes
  app.use('/api/auth', authRoutes);
  app.use('/api/events', eventRoutes);
  app.use('/api/registrations', registrationRoutes);

  // 404 & centralized error handling
  app.use(notFound);
  app.use(errorHandler);

  return app;
};

const startServer = async () => {
  validateEnv();
  await connectDB();

  const app = createApp();
  const server = app.listen(env.port, () => {
    console.log(`Server running in ${env.nodeEnv} mode on http://localhost:${env.port}`);
  });

  const gracefulShutdown = (signal) => {
    console.log(`${signal} received. Closing server gracefully...`);
    server.close(async () => {
      try {
        await mongoose.connection.close();
        console.log('MongoDB connection closed.');
        process.exit(0);
      } catch (err) {
        console.error('Error closing MongoDB connection:', err.message);
        process.exit(1);
      }
    });
  };

  process.on('SIGINT', () => gracefulShutdown('SIGINT'));
  process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));

  process.on('unhandledRejection', (reason) => {
    console.error('Unhandled Promise Rejection:', reason);
    gracefulShutdown('UNHANDLED_REJECTION');
  });

  return server;
};

if (require.main === module) {
  startServer().catch((err) => {
    console.error('Failed to start server:', err.message);
    process.exit(1);
  });
}

module.exports = { createApp, startServer };
