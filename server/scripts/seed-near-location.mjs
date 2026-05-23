import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import mongoose from 'mongoose';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(__dirname, '..', '.env') });

const args = process.argv.slice(2);
let lat = Number(args.find((a) => a.startsWith('--lat='))?.split('=')[1]);
let lng = Number(args.find((a) => a.startsWith('--lng='))?.split('=')[1]);

if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
  // Default: central Delhi (override with --lat= --lng=)
  lat = 28.6139;
  lng = 77.209;
  console.log(`No --lat/--lng provided. Using default ${lat}, ${lng}`);
  console.log('Example: node scripts/seed-near-location.mjs --lat=40.7128 --lng=-74.0060');
}

const MONGODB_URL = process.env.MONGODB_URL || 'mongodb://localhost:27017/zesty';

await mongoose.connect(MONGODB_URL);
const { seedRestaurantsNearLocation } = await import('../lib/seedNearLocation.js');
const force = process.env.FORCE_NEAR_SEED === '1';
const result = await seedRestaurantsNearLocation(lat, lng, { skipIfNearby: !force });
console.log(result.message || JSON.stringify(result));
await mongoose.disconnect();
process.exit(0);
