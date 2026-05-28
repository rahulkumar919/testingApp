const mongoose = require('mongoose');

const specialResultSchema = new mongoose.Schema(
  {
    marketType: { type: String, enum: ['starline', 'jackpot'], required: true, index: true },
    gameId: { type: mongoose.Schema.Types.ObjectId, required: true, refPath: 'gameModel', index: true },
    gameModel: { type: String, enum: ['StarlineGame', 'JackpotGame'], required: true },
    date: { type: String, required: true, index: true },
    session: { type: String, enum: ['open', 'close', 'single'], default: 'single' },
    pana: { type: String, required: true },
    digit: { type: String, default: null },
    declaredBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true }
);

specialResultSchema.index({ marketType: 1, gameId: 1, date: 1, session: 1 }, { unique: true });

module.exports = mongoose.model('SpecialResult', specialResultSchema);
