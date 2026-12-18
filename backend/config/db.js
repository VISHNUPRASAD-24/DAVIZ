import mongoose from 'mongoose';

mongoose.set('bufferCommands', false);

export const connectDB = async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/daviz', {
      serverSelectionTimeoutMS: 2000,
    });
    console.log("MongoDB Connected");
  } catch (error) {
    console.warn("MongoDB not connected — running with offline fallback:", error.message);
  }
};
