const express = require('express');
const router = express.Router();
const customerController = require('../controllers/customerController');
const { verifyToken } = require('../middlewares/authMiddleware');

router.post('/', verifyToken, customerController.createCustomer);
router.get('/', verifyToken, customerController.getCustomers);
router.post('/:id/pay', verifyToken, customerController.settleCustomerCredit);
router.get('/payments', verifyToken, customerController.getCustomerPayments);

module.exports = router;