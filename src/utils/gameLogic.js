'use strict';

const AppSettings = require('../models/AppSettings');
const { DEFAULT_GAME_RATES } = require('../constants');

/**
 * Get current game rates from DB (falls back to defaults)
 */
const getGameRates = async () => {
  const rates = await AppSettings.getValue('gameRates', DEFAULT_GAME_RATES);
  return rates;
};

/**
 * Get rate for a specific game type
 */
const getRateForGameType = async (gameType) => {
  const rates = await getGameRates();
  return rates[gameType] || 1;
};

/**
 * Check if a pana is a Single Pana (all 3 digits different)
 */
const isSinglePana = (pana) => {
  if (!pana || pana.length !== 3) return false;
  const digits = pana.split('');
  return new Set(digits).size === 3;
};

/**
 * Check if a pana is a Double Pana (exactly 2 same digits)
 */
const isDoublePana = (pana) => {
  if (!pana || pana.length !== 3) return false;
  const digits = pana.split('');
  const counts = {};
  digits.forEach((d) => { counts[d] = (counts[d] || 0) + 1; });
  const values = Object.values(counts);
  return values.includes(2) && values.length === 2;
};

/**
 * Check if a pana is a Triple Pana (all 3 digits same)
 */
const isTriplePana = (pana) => {
  if (!pana || pana.length !== 3) return false;
  return pana[0] === pana[1] && pana[1] === pana[2];
};

/**
 * Calculate digit from pana (sum of digits % 10)
 */
const panaToDigit = (pana) => {
  if (!pana) return null;
  const sum = pana.split('').reduce((acc, d) => acc + parseInt(d), 0);
  return (sum % 10).toString();
};

/**
 * Check if a number is odd
 */
const isOdd = (digit) => parseInt(digit) % 2 !== 0;

/**
 * Check if a number is even
 */
const isEven = (digit) => parseInt(digit) % 2 === 0;

/**
 * Validate bet number for a given game type
 */
const validateBetNumber = (gameType, number, session) => {
  switch (gameType) {
    case 'single_digit':
    case 'single_digit_bulk':
      return /^[0-9]$/.test(number);

    case 'jodi':
    case 'jodi_bulk':
    case 'jodi_bulk_2':
    case 'group_jodi':
    case 'digit_based_jodi':
    case 'two_digit_panel':
      return /^\d{2}$/.test(number);

    case 'single_pana':
    case 'single_pana_bulk':
      return /^\d{3}$/.test(number) && isSinglePana(number);

    case 'double_pana':
    case 'double_pana_bulk':
      return /^\d{3}$/.test(number) && isDoublePana(number);

    case 'triple_pana':
      return /^\d{3}$/.test(number) && isTriplePana(number);

    case 'sp_dp_tp':
    case 'choice_pana':
    case 'panel_group':
      return /^\d{3}$/.test(number);

    case 'half_sangam_a':
      // Format: digit-pana e.g. "5-123"
      return /^\d-\d{3}$/.test(number);

    case 'half_sangam_b':
      // Format: pana-digit e.g. "123-5"
      return /^\d{3}-\d$/.test(number);

    case 'full_sangam':
    case 'sangam_family':
      // Format: pana-pana e.g. "123-456"
      return /^\d{3}-\d{3}$/.test(number);

    case 'sp_motor':
      return /^\d{3}$/.test(number) && isSinglePana(number);

    case 'dp_motor':
      return /^\d{3}$/.test(number) && isDoublePana(number);

    case 'odd_even':
      return ['odd', 'even'].includes(number.toLowerCase());

    case 'red_bracket':
      return /^[0-9]$/.test(number);

    default:
      return number.length > 0;
  }
};

module.exports = {
  getGameRates,
  getRateForGameType,
  isSinglePana,
  isDoublePana,
  isTriplePana,
  panaToDigit,
  isOdd,
  isEven,
  validateBetNumber,
};
