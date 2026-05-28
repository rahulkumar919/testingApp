'use strict';

const express = require('express');
const ctrl = require('../controllers/settingsExtended.controller');
const upload = require('../middlewares/upload.middleware');

const router = express.Router();

router.get('/all', ctrl.all);
router.put('/main', ctrl.updateMain);
router.put('/timings', ctrl.updateTimings);
router.put('/contact', ctrl.updateContact);
router.get('/image-slider', ctrl.getImageSlider);
router.post('/image-slider', upload.single('image'), ctrl.addImageSlider);
router.delete('/image-slider/:id', ctrl.deleteImageSlider);
router.put('/popup-message', ctrl.updatePopup);
router.get('/video-list', ctrl.getVideoList);
router.post('/video-list', ctrl.addVideo);
router.delete('/video-list/:id', ctrl.deleteVideo);
router.put('/manual-payment', ctrl.manualPayment);
router.post('/manual-payment/qr', upload.single('qrCode'), ctrl.uploadManualPaymentQr);
router.put('/auto-result', ctrl.autoResult);
router.put('/gateway-limit', ctrl.gatewayLimit);

module.exports = router;
