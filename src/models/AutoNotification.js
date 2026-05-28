const mongoose = require('mongoose');

const autoNotificationSchema = new mongoose.Schema(
  {
    trigger: {
      type: String,
      enum: ['registration', 'first_deposit', 'result_declared', 'winning', 'low_balance'],
      required: true,
      unique: true,
    },
    title: { type: String, required: true, trim: true },
    message: { type: String, required: true },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

module.exports = mongoose.model('AutoNotification', autoNotificationSchema);
