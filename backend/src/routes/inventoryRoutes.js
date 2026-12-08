const express = require('express');
const router = express.Router();
const {
  getCategories,
  createCategory,
  getProducts,
  createProduct,
  updateProduct,
  adjustStock
} = require('../controllers/inventoryController');
const { verifyToken, authorizeRoles } = require('../middlewares/authMiddleware');

router.get('/categories', verifyToken, getCategories);
router.post('/categories', verifyToken, authorizeRoles('ADMIN', 'MANAGER'), createCategory);

router.get('/products', verifyToken, getProducts);
router.post('/products', verifyToken, authorizeRoles('ADMIN', 'MANAGER'), createProduct);
router.put('/products/:id', verifyToken, authorizeRoles('ADMIN', 'MANAGER'), updateProduct);

router.post('/stock-adjust', verifyToken, authorizeRoles('ADMIN', 'MANAGER'), adjustStock);

module.exports = router;