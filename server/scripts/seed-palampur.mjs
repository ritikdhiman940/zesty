import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import mongoose from 'mongoose';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(__dirname, '..', '.env') });

const MONGODB_URL = process.env.MONGODB_URL || 'mongodb://localhost:27017/zesty';

await mongoose.connect(MONGODB_URL);
const { seedPalampurSample } = await import('../lib/seedPalampur.js');
const result = await seedPalampurSample({ force: true });
console.log(result.message);
console.log(`Coordinates: ${result.coordinates.lat}, ${result.coordinates.lng}`);
await mongoose.disconnect();
process.exit(0);
