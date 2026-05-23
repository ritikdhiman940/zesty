import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import mongoose from 'mongoose';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(__dirname, '..', '.env') });

const MONGODB_URL = process.env.MONGODB_URL || 'mongodb://localhost:27017/zesty';

await mongoose.connect(MONGODB_URL);
const { seedSampleRestaurants } = await import('../seed-sample-data.js');
await seedSampleRestaurants();
await mongoose.disconnect();
console.log('Seed script finished.');
process.exit(0);
