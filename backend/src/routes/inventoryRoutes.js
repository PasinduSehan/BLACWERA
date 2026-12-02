const express = require('express');
const {
  createCategory,
  getCategories,
  createProduct,
  getProducts,
  recordStockMovement
} = require('../controllers/inventoryController');
const { authenticateToken, authorizeRoles } = require('../middlewares/authMiddleware');

const router = express.Router();

// Categories
router.post('/categories', authenticateToken, authorizeRoles('ADMIN', 'MANAGER'), createCategory);
router.get('/categories', authenticateToken, getCategories);

// Products
router.post('/products', authenticateToken, authorizeRoles('ADMIN', 'MANAGER'), createProduct);
router.get('/products', authenticateToken, getProducts);

// Stock Movements (IN / OUT)
router.post('/stock', authenticateToken, recordStockMovement);

module.exports = router;