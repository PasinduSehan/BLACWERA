const express = require('express');
const router = express.Router();
const {
  getUsers,
  createUser,
  updateUser,
  getAuditLogs
} = require('../controllers/userController');
const { verifyToken, authorizeRoles } = require('../middlewares/authMiddleware');

router.get('/', verifyToken, authorizeRoles('ADMIN', 'MANAGER'), getUsers);
router.post('/', verifyToken, authorizeRoles('ADMIN'), createUser);
router.put('/:id', verifyToken, authorizeRoles('ADMIN'), updateUser);
router.get('/audit-logs', verifyToken, authorizeRoles('ADMIN', 'MANAGER'), getAuditLogs);

module.exports = router;