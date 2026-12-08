const express = require('express');
const router = express.Router();
const salesController = require('../controllers/salesController');
const { verifyToken, authorizeRoles } = require('../middlewares/authMiddleware');

router.post('/invoices', verifyToken, salesController.createInvoice);
router.get('/invoices', verifyToken, salesController.getInvoices);
router.get('/dashboard', verifyToken, authorizeRoles('ADMIN', 'MANAGER'), salesController.getDashboardStats);
router.get('/summary', verifyToken, authorizeRoles('ADMIN', 'MANAGER'), salesController.getFinancialSummary);

router.post('/returns', verifyToken, salesController.createSalesReturn);
router.get('/returns', verifyToken, salesController.getReturns);

router.post('/expenses', verifyToken, authorizeRoles('ADMIN', 'MANAGER'), salesController.createExpense);
router.get('/expenses', verifyToken, authorizeRoles('ADMIN', 'MANAGER'), salesController.getExpenses);

router.post('/capital', verifyToken, authorizeRoles('ADMIN'), salesController.addCapitalEntry);
router.get('/capital', verifyToken, authorizeRoles('ADMIN', 'MANAGER'), salesController.getCapitalEntries);

module.exports = router;