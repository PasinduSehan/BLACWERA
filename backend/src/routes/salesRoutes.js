const express = require('express');
const { createInvoice, getInvoices, getDashboardStats } = require('../controllers/salesController');
const { authenticateToken, authorizeRoles } = require('../middlewares/authMiddleware');

const router = express.Router();

router.post('/invoices', authenticateToken, createInvoice);
router.get('/invoices', authenticateToken, getInvoices);
router.get('/dashboard', authenticateToken, authorizeRoles('ADMIN', 'MANAGER'), getDashboardStats);

module.exports = router;