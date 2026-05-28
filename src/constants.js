module.exports = {
  // Roles
  ROLES: {
    USER: 'user',
    ADMIN: 'admin',
    SUBADMIN: 'subadmin',
  },

  // Transaction types
  TRANSACTION_TYPES: {
    DEPOSIT: 'deposit',
    WITHDRAWAL: 'withdrawal',
    WINNING: 'winning',
    BET_PLACED: 'bet_placed',
    REFUND: 'refund',
    BONUS: 'bonus',
    ADJUSTMENT: 'adjustment',
  },

  // Transaction statuses
  TRANSACTION_STATUS: {
    PENDING: 'pending',
    APPROVED: 'approved',
    REJECTED: 'rejected',
  },

  // Bet statuses
  BET_STATUS: {
    PENDING: 'pending',
    WON: 'won',
    LOST: 'lost',
    CANCELLED: 'cancelled',
  },

  // Sessions
  SESSIONS: {
    OPEN: 'open',
    CLOSE: 'close',
  },

  // All 24 game types
  GAME_TYPES: [
    'single_digit',
    'jodi',
    'single_pana',
    'double_pana',
    'triple_pana',
    'half_sangam_a',
    'half_sangam_b',
    'full_sangam',
    'sp_dp_tp',
    'sp_motor',
    'dp_motor',
    'odd_even',
    'red_bracket',
    'group_jodi',
    'digit_based_jodi',
    'panel_group',
    'sangam_family',
    'two_digit_panel',
    'choice_pana',
    'single_digit_bulk',
    'jodi_bulk',
    'jodi_bulk_2',
    'single_pana_bulk',
    'double_pana_bulk',
  ],

  // Default game rates (multipliers)
  DEFAULT_GAME_RATES: {
    single_digit: 9,
    jodi: 90,
    single_pana: 150,
    double_pana: 300,
    triple_pana: 600,
    half_sangam_a: 1000,
    half_sangam_b: 1000,
    full_sangam: 10000,
    sp_dp_tp: 100,
    sp_motor: 150,
    dp_motor: 300,
    odd_even: 2,
    red_bracket: 9,
    group_jodi: 90,
    digit_based_jodi: 90,
    panel_group: 150,
    sangam_family: 1000,
    two_digit_panel: 90,
    choice_pana: 150,
    single_digit_bulk: 9,
    jodi_bulk: 90,
    jodi_bulk_2: 90,
    single_pana_bulk: 150,
    double_pana_bulk: 300,
  },

  // Default settings
  DEFAULT_SETTINGS: {
    minBet: 1000,        // in paise = ₹10
    maxBet: 500000,      // in paise = ₹5000
    minDeposit: 10000,   // in paise = ₹100
    maxDeposit: 5000000,  // in paise = ₹50000
    minWithdraw: 20000,   // in paise = ₹200
    maxWithdraw: 5000000, // in paise = ₹50000
    minWithdrawal: 20000, // in paise = ₹200
    withdrawStartTime: '10:00',
    withdrawEndTime: '22:00',
    depositStartTime: '00:00',
    depositEndTime: '23:59',
    maintenanceMode: false,
    maintenanceMessage: 'Server is under maintenance.',
    noticeText: 'Welcome to Tox87! Play responsibly. Minimum age 18+.',
    bannerImages: [],
    upiId: 'tox87@upi',
    upiName: 'Tox87 Gaming',
    registrationBonus: 0,
    contactWhatsapp: '',
    contactTelegram: '',
    contactEmail: '',
    homePopupMessage: '',
    homePopupActive: false,
    autoResultEnabled: false,
    autoResultApiUrl: '',
    manualPaymentMode: true,
  },

  // OTP config
  OTP_EXPIRY_MINUTES: 10,
  OTP_MAX_ATTEMPTS: 3,

  // Weekdays
  WEEKDAYS: ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'],

  // Pagination
  DEFAULT_PAGE_SIZE: 20,
  MAX_PAGE_SIZE: 100,
};
