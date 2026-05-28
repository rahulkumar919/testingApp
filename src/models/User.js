const mongoose = require('mongoose');
const { ROLES } = require('../constants');
const { v4: uuidv4 } = require('uuid');

const userSchema = new mongoose.Schema(
  {
    phone: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      match: [/^[6-9]\d{9}$/, 'Invalid Indian phone number'],
    },
    name: {
      type: String,
      trim: true,
      default: '',
    },
    email: {
      type: String,
      trim: true,
      lowercase: true,
      default: null,
    },
    passwordHash: {
      type: String,
      default: null, // null until MPIN is set
    },
    walletBalance: {
      type: Number,
      default: 0, // stored in paise
      min: 0,
    },
    role: {
      type: String,
      enum: Object.values(ROLES),
      default: ROLES.USER,
    },
    isBlocked: {
      type: Boolean,
      default: false,
    },
    isVerified: {
      type: Boolean,
      default: false,
    },
    hasMpin: {
      type: Boolean,
      default: false,
    },
    referralCode: {
      type: String,
      unique: true,
      default: () => uuidv4().substring(0, 8).toUpperCase(),
    },
    referredBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    fcmToken: {
      type: String,
      default: null,
    },
    lastLoginAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(doc, ret) {
        delete ret.passwordHash;
        ret.walletBalanceRupees = ret.walletBalance / 100;
        return ret;
      },
    },
  }
);

userSchema.index({ phone: 1 });
userSchema.index({ role: 1 });
userSchema.index({ referralCode: 1 });

module.exports = mongoose.model('User', userSchema);
