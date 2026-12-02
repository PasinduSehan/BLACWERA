const express = require('express');
const { register, login, getMe } = require('../controllers/authController');
const { authenticateToken, authorizeRoles } = require('../middlewares/authMiddleware');

const router = express.Router();

router.post('/register', register);
router.post('/login', login);
router.get('/me', authenticateToken, getMe);

// RBAC Test Route (ADMIN හට පමණක් ප්‍රවේශ විය හැක)
router.get('/admin-only', authenticateToken, authorizeRoles('ADMIN'), (req, res) => {
  res.status(200).json({ message: 'Welcome Admin! You have full ERP access.', user: req.user });
});

module.exports = router;