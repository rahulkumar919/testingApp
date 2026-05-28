'use strict';

const StarlineGame = require('../models/StarlineGame');
const { createSpecialMarketController } = require('./specialMarket.controller');

module.exports = createSpecialMarketController({
  marketType: 'starline',
  gameModel: 'StarlineGame',
  GameModel: StarlineGame,
});
