/**
 * Creates or updates a restaurant manager login linked to a specific outlet.
 *
 *   cd server && npm run ensure-restaurant
 *   cd server && npm run ensure-restaurant -- "Near You 1 — Spice Kitchen"
 *
 * Env: RESTAURANT_NAME, RESTAURANT_USER_EMAIL, RESTAURANT_USER_PASSWORD
 */
import 'dotenv/config';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';

const MONGODB_URL = process.env.MONGODB_URL || 'mongodb://localhost:27017/zesty';

function emailFromRestaurantName(name) {
  const slug = (name.split('—').pop() || name)
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  return `${slug || 'restaurant'}@zesty.com`;
}

const restaurantNameArg = process.argv.slice(2).join(' ').trim();
const RESTAURANT_NAME = process.env.RESTAURANT_NAME || restaurantNameArg || '';
const EMAIL = (
  process.env.RESTAURANT_USER_EMAIL ||
  (RESTAURANT_NAME ? emailFromRestaurantName(RESTAURANT_NAME) : 'restaurant@zesty.com')
).toLowerCase().trim();
const PASSWORD = process.env.RESTAURANT_USER_PASSWORD || 'ZestyRestaurant!123';

async function main() {
  await mongoose.connect(MONGODB_URL);
  const db = mongoose.connection.db;

  let rest;
  if (RESTAURANT_NAME) {
    rest = await db.collection('restaurants').findOne({
      name: { $regex: new RegExp(`^${RESTAURANT_NAME.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') },
    });
    if (!rest) {
      rest = await db.collection('restaurants').findOne({
        name: { $regex: new RegExp(RESTAURANT_NAME.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i') },
      });
    }
  } else {
    rest = await db.collection('restaurants').findOne({}, { sort: { _id: 1 } });
  }

  if (!rest) {
    console.error(
      RESTAURANT_NAME
        ? `No restaurant matching "${RESTAURANT_NAME}". Run seed:near or seed:palampur first.`
        : 'No restaurant found. Add at least one restaurant in MongoDB first.',
    );
    process.exit(1);
  }

  const hash = bcrypt.hashSync(PASSWORD, 10);
  const now = new Date();
  const displayName = `${rest.name} — Manager`;

  await db.collection('users').updateOne(
    { email: EMAIL },
    {
      $set: {
        name: displayName,
        email: EMAIL,
        password_hash: hash,
        avatar: 'R',
        role: 'restaurant_admin',
        managed_restaurant_id: rest._id,
        managed_restaurant_ids: [rest._id],
        theme_preference: 'dark',
        updatedAt: now,
      },
      $setOnInsert: {
        loyalty_points: 0,
        phone: '',
        createdAt: now,
      },
    },
    { upsert: true },
  );

  console.log('\n✅ Restaurant panel account ready');
  console.log('   Email:    ', EMAIL);
  console.log('   Password: ', PASSWORD);
  console.log('   Linked to:', rest.name);
  console.log('   Outlet ID:', rest._id.toString());
  console.log('   Log in at /auth → Restaurant admin, then open /restaurant/panel\n');

  await mongoose.disconnect();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
