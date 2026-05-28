'use strict';

const express = require('express');
const ctrl = require('../controllers/subadmin.controller');

const router = express.Router();

router.get('/', ctrl.list);
router.post('/', ctrl.create);
router.put('/:id', ctrl.update);
router.delete('/:id', ctrl.remove);
router.post('/:id/toggle', ctrl.toggle);

module.exports = router;
