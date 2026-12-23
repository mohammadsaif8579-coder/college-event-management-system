const mongoose = require('mongoose');
const connectDB = require('../config/db');
const { env, validateEnv } = require('../config/env');
const { User } = require('../models/User');

const getSeedUsers = () => {
  const adminEmail = process.env.SEED_ADMIN_EMAIL;
  const adminPassword = process.env.SEED_ADMIN_PASSWORD;
  const organizerEmail = process.env.SEED_ORGANIZER_EMAIL;
  const organizerPassword = process.env.SEED_ORGANIZER_PASSWORD;

  const users = [];

  if (adminEmail && adminPassword) {
    users.push({
      name: process.env.SEED_ADMIN_NAME || 'College Admin',
      email: adminEmail.toLowerCase().trim(),
      password: adminPassword,
      role: 'admin',
      department: 'Administration',
    });
  }

  if (organizerEmail && organizerPassword) {
    users.push({
      name: process.env.SEED_ORGANIZER_NAME || 'Event Organizer',
      email: organizerEmail.toLowerCase().trim(),
      password: organizerPassword,
      role: 'organizer',
      department: 'Student Activities',
    });
  }

  return users;
};

const seed = async () => {
  validateEnv();

  if (env.nodeEnv === 'production') {
    throw new Error('Refusing to run seed script in production mode.');
  }

  const seedUsers = getSeedUsers();
  if (seedUsers.length === 0) {
    throw new Error(
      'No seed credentials configured. Set SEED_ADMIN_EMAIL/SEED_ADMIN_PASSWORD and/or SEED_ORGANIZER_EMAIL/SEED_ORGANIZER_PASSWORD in .env.'
    );
  }

  await connectDB();

  for (const userData of seedUsers) {
    if (userData.password.length < 8) {
      throw new Error(`Seed password for ${userData.email} must be at least 8 characters long.`);
    }

    const existing = await User.findOne({ email: userData.email });
    if (existing) {
      console.log(`Skipped existing ${userData.role}: ${userData.email}`);
      continue;
    }

    await User.create(userData);
    console.log(`Created ${userData.role}: ${userData.email}`);
  }
};

seed()
  .catch((err) => {
    console.error('Seed failed:', err.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.connection.close();
  });
