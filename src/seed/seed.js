'use strict';

require('dotenv').config({ path: require('path').join(__dirname, '../../.env') });
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const connectDB = require('../config/db');
const User = require('../models/User');
const Game = require('../models/Game');
const AppSettings = require('../models/AppSettings');
const { DEFAULT_GAME_RATES, DEFAULT_SETTINGS } = require('../constants');

const seed = async () => {
  await connectDB();
  console.log('🌱 Starting seed...');

  // ── Admin User ──
  const adminPhone = '9999999999';
  let admin = await User.findOne({ phone: adminPhone });

  if (!admin) {
    const salt = await bcrypt.genSalt(10);
    const hash = await bcrypt.hash('1234', salt); // Default MPIN: 1234

    admin = await User.create({
      phone: adminPhone,
      name: 'Super Admin',
      role: 'admin',
      isVerified: true,
      hasMpin: true,
      passwordHash: hash,
      walletBalance: 0,
    });
    console.log(`✅ Admin created: ${adminPhone} | MPIN: 1234`);
  } else {
    console.log(`ℹ️  Admin already exists: ${adminPhone}`);
  }

  // ── Sample Games ──
  const games = [
    {
      name: 'Milan Day',
      openTime: '15:00',
      closeTime: '17:00',
      days: ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'],
      sortOrder: 1,
    },
    {
      name: 'Kalyan',
      openTime: '15:45',
      closeTime: '17:45',
      days: ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'],
      sortOrder: 2,
    },
    {
      name: 'Main Mumbai',
      openTime: '09:00',
      closeTime: '11:00',
      days: ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'],
      sortOrder: 3,
    },
    {
      name: 'Rajdhani Day',
      openTime: '13:30',
      closeTime: '15:30',
      days: ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'],
      sortOrder: 4,
    },
    {
      name: 'Milan Night',
      openTime: '21:00',
      closeTime: '23:00',
      days: ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'],
      sortOrder: 5,
    },
    {
      name: 'Kalyan Night',
      openTime: '21:30',
      closeTime: '23:30',
      days: ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'],
      sortOrder: 6,
    },
    {
      name: 'Supreme Day',
      openTime: '10:00',
      closeTime: '12:00',
      days: ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'],
      sortOrder: 7,
    },
  ];

  for (const gameData of games) {
    const existing = await Game.findOne({ name: gameData.name });
    if (!existing) {
      await Game.create(gameData);
      console.log(`✅ Game created: ${gameData.name}`);
    } else {
      console.log(`ℹ️  Game already exists: ${gameData.name}`);
    }
  }

  // ── Default Settings ──
  const settings = [
    { key: 'minBet', value: DEFAULT_SETTINGS.minBet, description: 'Minimum bet amount in paise' },
    { key: 'maxBet', value: DEFAULT_SETTINGS.maxBet, description: 'Maximum bet amount in paise' },
    { key: 'minDeposit', value: DEFAULT_SETTINGS.minDeposit, description: 'Minimum deposit in paise' },
    { key: 'minWithdrawal', value: DEFAULT_SETTINGS.minWithdrawal, description: 'Minimum withdrawal in paise' },
    { key: 'maintenanceMode', value: false, description: 'Enable/disable maintenance mode' },
    { key: 'noticeText', value: DEFAULT_SETTINGS.noticeText, description: 'Marquee notice text' },
    { key: 'bannerImages', value: [], description: 'Home screen banner images' },
    { key: 'upiId', value: DEFAULT_SETTINGS.upiId, description: 'UPI ID for deposits' },
    { key: 'upiName', value: DEFAULT_SETTINGS.upiName, description: 'UPI account name' },
    { key: 'gameRates', value: DEFAULT_GAME_RATES, description: 'Game type win multipliers' },
  ];

  for (const setting of settings) {
    const existing = await AppSettings.findOne({ key: setting.key });
    if (!existing) {
      await AppSettings.create(setting);
      console.log(`✅ Setting created: ${setting.key}`);
    } else {
      console.log(`ℹ️  Setting already exists: ${setting.key}`);
    }
  }

  // ── Test User ──
  const testPhone = '9876543210';
  let testUser = await User.findOne({ phone: testPhone });
  if (!testUser) {
    const salt = await bcrypt.genSalt(10);
    const hash = await bcrypt.hash('1234', salt);
    testUser = await User.create({
      phone: testPhone,
      name: 'Test User',
      role: 'user',
      isVerified: true,
      hasMpin: true,
      passwordHash: hash,
      walletBalance: 500000, // ₹5000 in paise
    });
    console.log(`✅ Test user created: ${testPhone} | MPIN: 1234 | Balance: ₹5000`);
  }

  console.log('\n🎉 Seed completed successfully!');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log('Admin:     Phone: 9999999999 | MPIN: 1234');
  console.log('Test User: Phone: 9876543210 | MPIN: 1234');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');

  await mongoose.disconnect();
  process.exit(0);
};

seed().catch((err) => {
  console.error('❌ Seed failed:', err);
  process.exit(1);
});
