import mongoose, { Schema, type Document } from 'mongoose';

export interface UserDocument extends Document {
  email: string;
  passwordHash: string;
  role: 'OPERATOR';
  createdAt: Date;
  updatedAt: Date;
}

const userSchema = new Schema<UserDocument>(
  {
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    passwordHash: {
      type: String,
      required: true,
    },
    role: {
      type: String,
      enum: ['OPERATOR'],
      default: 'OPERATOR',
      required: true,
    },
  },
  { timestamps: true },
);

export const UserModel = mongoose.model<UserDocument>('User', userSchema);
