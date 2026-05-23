/**
 * Ensures demo rider user exists (for existing DBs that were seeded before rider seed).
 * Run from server/: node scripts/ensure-rider-user.mjs
 */
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import dotenv from 'dotenv';

dotenv.config();

const MONGODB_URL = process.env.MONGODB_URL || 'mongodb://localhost:27017/zesty';

const userSchema = new mongoose.Schema({
  name: String,
  email: String,
  password_hash: String,
  role: String,
  rider_vehicle: String,
  rider_license_id: String,
  rider_kyc_status: String,
}, { strict: false });

const User = mongoose.models.User || mongoose.model('User', userSchema);

async function main() {
  await mongoose.connect(MONGODB_URL);
  const existing = await User.findOne({ email: 'rider@zesty.com' });
  if (existing) {
    console.log('rider@zesty.com already exists');
    await mongoose.disconnect();
    return;
  }
  const hash = bcrypt.hashSync('ZestyRider!123', 10);
  await User.create({
    name: 'Demo Rider',
    email: 'rider@zesty.com',
    password_hash: hash,
    avatar: '🏍',
    role: 'rider',
    rider_vehicle: 'Motorbike',
    rider_license_id: 'DL-12-DEMO-0001',
    rider_kyc_status: 'verified',
  });
  console.log('Created rider@zesty.com / ZestyRider!123 (KYC verified)');
  await mongoose.disconnect();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
