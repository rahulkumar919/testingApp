const mongoose = require('mongoose');

const cuttingGroupSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, unique: true },
    markets: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Game' }],
    cuttings: [{ type: mongoose.Schema.Types.ObjectId, ref: 'OCCutting' }],
  },
  { timestamps: true }
);

module.exports = mongoose.model('CuttingGroup', cuttingGroupSchema);
