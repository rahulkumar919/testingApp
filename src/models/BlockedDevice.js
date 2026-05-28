const mongoose = require('mongoose');

const blockedDeviceSchema = new mongoose.Schema(
  {
    deviceId: { type: String, required: true, trim: true, unique: true },
    reason: { type: String, default: '' },
    blockedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true }
);

module.exports = mongoose.model('BlockedDevice', blockedDeviceSchema);
