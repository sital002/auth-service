import mongoose, { Schema, Document } from "mongoose";

export interface IUser extends Document {
  _id: mongoose.ObjectId;
  email: string;
  password: string;
  name?: string;
  roles: string[];
  isVerified: boolean;
  createdAt: Date;
  verificationToken: string;
  updatedAt: Date;
}

const UserSchema: Schema<IUser> = new Schema(
  {
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    password: {
      type: String,
      required: true,
    },
    name: {
      type: String,
      default: null,
      trim: true,
    },
    roles: {
      type: [String],
      default: ["user"],
    },
    verificationToken: {
      type: String,
    },
    isVerified: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
);

const User = mongoose.model<IUser>("User", UserSchema);
export default User;
