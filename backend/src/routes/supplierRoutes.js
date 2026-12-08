const express = require('express');
const router = express.Router();
const supplierController = require('../controllers/supplierController');
const { verifyToken, authorizeRoles } = require('../middlewares/authMiddleware');

router.post('/', verifyToken, authorizeRoles('ADMIN', 'MANAGER'), supplierController.createSupplier);
router.get('/', verifyToken, authorizeRoles('ADMIN', 'MANAGER'), supplierController.getSuppliers);

router.post('/grn', verifyToken, authorizeRoles('ADMIN', 'MANAGER'), supplierController.createPurchaseOrder);
router.get('/grn', verifyToken, authorizeRoles('ADMIN', 'MANAGER'), supplierController.getPurchaseOrders);

router.post('/purchase-orders', verifyToken, authorizeRoles('ADMIN', 'MANAGER'), supplierController.createPurchaseOrder);
router.get('/purchase-orders', verifyToken, authorizeRoles('ADMIN', 'MANAGER'), supplierController.getPurchaseOrders);

router.post('/:id/pay', verifyToken, authorizeRoles('ADMIN', 'MANAGER'), supplierController.settleSupplierPayment);
router.get('/payments', verifyToken, authorizeRoles('ADMIN', 'MANAGER'), supplierController.getSupplierPayments);

module.exports = router;