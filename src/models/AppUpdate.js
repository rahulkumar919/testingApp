const mongoose = require('mongoose');

const appUpdateSchema = new mongoose.Schema(
  {
    version: { type: String, required: true, trim: true },
    apkUrl: { type: String, required: true, trim: true },
    forceUpdate: { type: Boolean, default: false },
    message: { type: String, default: '' },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

appUpdateSchema.index({ createdAt: -1 });

module.exports = mongoose.model('AppUpdate', appUpdateSchema);
