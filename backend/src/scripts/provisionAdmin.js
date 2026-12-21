import bcrypt from 'bcryptjs';
import dotenv from 'dotenv';
import mongoose from 'mongoose';
import User from '../models/User.js';

dotenv.config();

async function provisionInitialAdmin() {
  const name = process.env.INITIAL_ADMIN_NAME?.trim();
  const email = process.env.INITIAL_ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.INITIAL_ADMIN_PASSWORD;
  const mongoUri = process.env.MONGO_URI || 'mongodb://localhost:27017/emergency_db';

  if (!name || !email || !password) {
    console.error(
      '[ProvisionAdmin] Set INITIAL_ADMIN_NAME, INITIAL_ADMIN_EMAIL, and INITIAL_ADMIN_PASSWORD in your environment before running this script.'
    );
    process.exit(1);
  }

  if (password.length < 8) {
    console.error('[ProvisionAdmin] INITIAL_ADMIN_PASSWORD must be at least 8 characters.');
    process.exit(1);
  }

  await mongoose.connect(mongoUri);
  try {
    const existing = await User.findOne({ email });
    if (existing) {
      console.error(`[ProvisionAdmin] Account already exists for ${email}. No changes made.`);
      process.exitCode = 1;
      return;
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const admin = await User.create({
      name,
      username: email.split('@')[0],
      email,
      passwordHash,
      role: 'Admin',
      serviceType: 'ALL',
      isActive: true,
      sector: 'System Infrastructure',
      terminal: 'ADM-ROOT-01',
    });

    console.log(`[ProvisionAdmin] Initial Admin provisioned: ${admin.email} (id=${admin._id.toString()})`);
  } finally {
    await mongoose.disconnect();
  }
}

provisionInitialAdmin().catch((err) => {
  console.error(`[ProvisionAdmin] Failed: ${err.message}`);
  process.exit(1);
});
