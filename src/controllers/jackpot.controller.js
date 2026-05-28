'use strict';

const JackpotGame = require('../models/JackpotGame');
const { createSpecialMarketController } = require('./specialMarket.controller');

module.exports = createSpecialMarketController({
  marketType: 'jackpot',
  gameModel: 'JackpotGame',
  GameModel: JackpotGame,
});
