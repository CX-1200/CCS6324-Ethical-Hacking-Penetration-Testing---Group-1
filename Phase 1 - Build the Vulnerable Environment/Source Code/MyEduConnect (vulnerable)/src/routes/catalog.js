// src/routes/catalog.js
const express     = require('express');
const router      = express.Router();
const catalogCtrl = require('../controllers/catalogController');

// Public catalog — no login required
router.get('/',                  catalogCtrl.index);
router.get('/course/:courseId',  catalogCtrl.coursePreview);
router.get('/promotions',        catalogCtrl.promotions);

module.exports = router;