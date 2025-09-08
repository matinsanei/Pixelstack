// مسیر: src/models/User.ts

import mongoose, { Schema, Document, models, Model } from 'mongoose';

// اینترفیس برای تایپ‌دهی به داکیومنت کاربر
export interface IUser extends Document {
  email: string;
  phone?: {
    number: string;
    verified: boolean;
  };
  roles: string[];
  status: string;
  // می‌توانید فیلدهای دیگری مثل نام، نام خانوادگی و... را هم اینجا اضافه کنید
}

// اسکیما یا ساختار داده کاربر در MongoDB
const UserSchema: Schema<IUser> = new Schema({
  email: {
    type: String,
    required: [true, 'Please provide an email.'],
    unique: true,
    match: [/.+\@.+\..+/, 'Please fill a valid email address'],
  },
  phone: {
    number: { type: String },
    verified: { type: Boolean, default: false },
  },
  roles: {
    type: [String],
    default: ['user'],
  },
  status: {
    type: String,
    default: 'active',
  },
}, { timestamps: true }); // timestamps به صورت خودکار فیلدهای createdAt و updatedAt را اضافه می‌کند

// از ساخته شدن مدل تکراری جلوگیری می‌کند
const User: Model<IUser> = models.User || mongoose.model<IUser>('User', UserSchema);

export { User };