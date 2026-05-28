const mongoose = require('mongoose');

const permissionsSchema = new mongoose.Schema(
  {
    viewUsers: { type: Boolean, default: false },
    editWallet: { type: Boolean, default: false },
    declareResult: { type: Boolean, default: false },
    approveDeposits: { type: Boolean, default: false },
    approveWithdrawals: { type: Boolean, default: false },
    sendNotifications: { type: Boolean, default: false },
    viewReports: { type: Boolean, default: false },
  },
  { _id: false }
);

const subAdminSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    phone: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      match: [/^[6-9]\d{9}$/, 'Invalid Indian phone number'],
    },
    passwordHash: { type: String, required: true },
    permissions: { type: permissionsSchema, default: () => ({}) },
    isActive: { type: Boolean, default: true },
  },
  {
    timestamps: true,
    toJSON: {
      transform(doc, ret) {
        delete ret.passwordHash;
        return ret;
      },
    },
  }
);

module.exports = mongoose.model('SubAdmin', subAdminSchema);
