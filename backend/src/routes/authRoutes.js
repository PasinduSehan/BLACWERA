const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');
const { verifyToken, authorizeRoles } = require('../middlewares/authMiddleware');

router.post('/register', authController.register);
router.post('/login', authController.login);
router.put('/profile', verifyToken, authController.updateProfile);
router.put('/change-password', verifyToken, authController.changePassword);

// Admin-only Staff Management routes
router.get('/users', verifyToken, authorizeRoles('ADMIN'), authController.getAllUsers);
router.put('/users/:id', verifyToken, authorizeRoles('ADMIN'), authController.updateUserAccess);

module.exports = router;