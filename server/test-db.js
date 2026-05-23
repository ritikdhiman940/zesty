import { MongoClient } from 'mongodb';
import dotenv from 'dotenv';

// Load environment variables
dotenv.config();

const uri = process.env.MONGODB_URL || 'mongodb://localhost:27017/zesty';

async function testConnection() {
  const client = new MongoClient(uri);

  try {
    console.log('Testing MongoDB connection...');
    console.log('URL:', uri.replace(/\/\/.*@/, '//***:***@')); // Hide credentials
    await client.connect();
    console.log('✅ Connected successfully!');
    await client.close();
  } catch (error) {
    console.error('❌ Connection failed:', error.message);
  }
}

testConnection();