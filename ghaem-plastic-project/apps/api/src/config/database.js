import mongoose from 'mongoose';
import { MONGO_URI } from './index.js';
import { logger } from '../utils/logger.js';

const connectDB = async () => {
  try {
    await mongoose.connect(MONGO_URI);
    logger.info('✅ Successfully connected to MongoDB');
  } catch (error) {
    logger.error('❌ Failed to connect to MongoDB', error);
    process.exit(1);
  }
};

export default connectDB;