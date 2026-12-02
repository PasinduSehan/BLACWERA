const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

// 1. Create Category (ADMIN / MANAGER)
const createCategory = async (req, res) => {
  try {
    const { name, description } = req.body;
    if (!name) return res.status(400).json({ message: 'Category name is required.' });

    const category = await prisma.category.create({
      data: { name, description }
    });
    res.status(201).json({ message: 'Category created', category });
  } catch (error) {
    if (error.code === 'P2002') {
      return res.status(409).json({ message: 'Category already exists.' });
    }
    res.status(500).json({ message: 'Error creating category', error: error.message });
  }
};

// 2. Get All Categories
const getCategories = async (req, res) => {
  try {
    const categories = await prisma.category.findMany({
      include: { _count: { select: { products: true } } }
    });
    res.status(200).json({ categories });
  } catch (error) {
    res.status(500).json({ message: 'Error fetching categories', error: error.message });
  }
};

// 3. Create Product (ADMIN / MANAGER)
const createProduct = async (req, res) => {
  try {
    const { sku, name, categoryId, costPrice, sellingPrice, reorderLevel } = req.body;

    if (!sku || !name || !categoryId || costPrice == null || sellingPrice == null) {
      return res.status(400).json({ message: 'SKU, name, categoryId, costPrice, and sellingPrice are required.' });
    }

    const product = await prisma.product.create({
      data: {
        sku,
        name,
        categoryId,
        costPrice,
        sellingPrice,
        reorderLevel: reorderLevel || 5
      }
    });

    res.status(201).json({ message: 'Product created successfully', product });
  } catch (error) {
    if (error.code === 'P2002') {
      return res.status(409).json({ message: 'Product with this SKU already exists.' });
    }
    res.status(500).json({ message: 'Error creating product', error: error.message });
  }
};

// 4. Get All Products with Real-Time Calculated Stock
const getProducts = async (req, res) => {
  try {
    const products = await prisma.product.findMany({
      include: {
        category: { select: { id: true, name: true } },
        stockLogs: { select: { type: true, quantity: true } }
      },
      orderBy: { createdAt: 'desc' }
    });

    // StockLedger එකෙන් Current Stock එක ගණනය කිරීම
    const formattedProducts = products.map((product) => {
      const currentStock = product.stockLogs.reduce((total, log) => {
        return log.type === 'IN' ? total + log.quantity : total - log.quantity;
      }, 0);

      const { stockLogs, ...productData } = product;
      return {
        ...productData,
        currentStock,
        lowStockAlert: currentStock <= product.reorderLevel
      };
    });

    res.status(200).json({ products: formattedProducts });
  } catch (error) {
    res.status(500).json({ message: 'Error fetching products', error: error.message });
  }
};

// 5. Record Stock Movement (IN / OUT) with Prisma Transaction & Audit Log
const recordStockMovement = async (req, res) => {
  try {
    const { productId, type, quantity, referenceNo } = req.body;
    const userId = req.user.id;

    if (!productId || !type || !quantity || quantity <= 0) {
      return res.status(400).json({ message: 'Valid productId, type (IN/OUT), and positive quantity are required.' });
    }

    if (!['IN', 'OUT'].includes(type)) {
      return res.status(400).json({ message: 'Movement type must be IN or OUT.' });
    }

    // Atomic Database Transaction
    const result = await prisma.$transaction(async (tx) => {
      const product = await tx.product.findUnique({
        where: { id: productId },
        include: { stockLogs: true }
      });

      if (!product) {
        throw new Error('PRODUCT_NOT_FOUND');
      }

      const currentStock = product.stockLogs.reduce((total, log) => {
        return log.type === 'IN' ? total + log.quantity : total - log.quantity;
      }, 0);

      // Stock OUT වෙද්දී ප්‍රමාණවත් Stock තියෙද බැලීම
      if (type === 'OUT' && currentStock < quantity) {
        throw new Error(`INSUFFICIENT_STOCK:${currentStock}`);
      }

      const ledgerEntry = await tx.stockLedger.create({
        data: {
          productId,
          type,
          quantity: Number(quantity),
          referenceNo: referenceNo || null,
          createdById: userId
        }
      });

      await tx.auditLog.create({
        data: {
          userId,
          action: `STOCK_${type} (${quantity})`,
          tableName: 'StockLedger',
          recordId: ledgerEntry.id
        }
      });

      const updatedStock = type === 'IN' ? currentStock + Number(quantity) : currentStock - Number(quantity);
      return { ledgerEntry, updatedStock };
    });

    res.status(201).json({
      message: `Stock ${type} recorded successfully`,
      ledger: result.ledgerEntry,
      currentStock: result.updatedStock
    });
  } catch (error) {
    if (error.message === 'PRODUCT_NOT_FOUND') {
      return res.status(404).json({ message: 'Product not found.' });
    }
    if (error.message.startsWith('INSUFFICIENT_STOCK:')) {
      const available = error.message.split(':')[1];
      return res.status(400).json({ message: `Insufficient stock. Available quantity: ${available}` });
    }
    res.status(500).json({ message: 'Error recording stock movement', error: error.message });
  }
};

module.exports = {
  createCategory,
  getCategories,
  createProduct,
  getProducts,
  recordStockMovement
};