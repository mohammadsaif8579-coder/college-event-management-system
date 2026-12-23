const mongoose = require('mongoose');
const { env } = require('./env');

const connectDB = async () => {
  mongoose.set('strictQuery', true);

  const conn = await mongoose.connect(env.mongoUri, {
    autoIndex: env.nodeEnv !== 'production',
  });

  if (env.nodeEnv !== 'test') {
    console.log(`MongoDB connected: ${conn.connection.host}/${conn.connection.name}`);
  }

  return conn;
};

mongoose.connection.on('disconnected', () => {
  if (env.nodeEnv !== 'test') {
    console.warn('MongoDB disconnected.');
  }
});

mongoose.connection.on('error', (err) => {
  console.error('MongoDB connection error:', err.message);
});

module.exports = connectDB;
