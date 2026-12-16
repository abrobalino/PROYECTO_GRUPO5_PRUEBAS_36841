const router = require('express').Router();
const ctrl = require('../controllers/auth.controller');

router.post('/login', ctrl.login);
router.get('/me', ctrl.me);
router.post('/logout', ctrl.logout);

module.exports = router;

