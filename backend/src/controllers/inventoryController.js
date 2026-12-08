const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

// 1. GET ALL CATEGORIES
const getCategories = async (req, res) => {
  try {
    const categories = await prisma.category.findMany({
      include: { _count: { select: { products: true } } },
      orderBy: { name: 'asc' }
    });
    res.json({ categories });
  } catch (err) {
    res.status(500).json({ message: 'Failed to load categories', error: err.message });
  }
};

// 2. CREATE CATEGORY
const createCategory = async (req, res) => {
  try {
    const { name, description, sizes, colors } = req.body;
    if (!name) return res.status(400).json({ message: 'Category name is required' });

    const category = await prisma.category.create({
      data: {
        name: name.trim(),
        description: description || null,
        sizes: sizes || [],
        colors: colors || []
      }
    });

    res.status(201).json({ message: 'Category created', category });
  } catch (err) {
    if (err.code === 'P2002') {
      return res.status(400).json({ message: 'Category already exists' });
    }
    res.status(500).json({ message: 'Failed to create category', error: err.message });
  }
};

// 3. GET ALL PRODUCTS (With live stock calculation from StockLedger)
const getProducts = async (req, res) => {
  try {
    const [products, stockGroups] = await Promise.all([
      prisma.product.findMany({
        include: { category: true },
        orderBy: { createdAt: 'desc' }
      }),
      prisma.stockLedger.groupBy({
        by: ['productId', 'type'],
        _sum: { quantity: true }
      })
    ]);

    const stockMap = {};
    stockGroups.forEach((row) => {
      if (!stockMap[row.productId]) stockMap[row.productId] = 0;
      if (row.type === 'IN') stockMap[row.productId] += row._sum.quantity || 0;
      if (row.type === 'OUT') stockMap[row.productId] -= row._sum.quantity || 0;
    });

    const formatted = products.map((p) => {
      const currentStock = stockMap[p.id] || 0;
      return {
        ...p,
        currentStock,
        lowStockAlert: currentStock <= p.reorderLevel
      };
    });

    res.json({ products: formatted });
  } catch (err) {
    res.status(500).json({ message: 'Failed to load products', error: err.message });
  }
};

// 4. CREATE NEW PRODUCT (Supports optional Opening Stock entry in StockLedger)
const createProduct = async (req, res) => {
  try {
    const {
      sku,
      name,
      brand,
      size,
      color,
      categoryId,
      costPrice,
      sellingPrice,
      reorderLevel = 5,
      initialStock = 0
    } = req.body;

    if (!sku || !name || !categoryId) {
      return res.status(400).json({ message: 'SKU, Name, and Category are required' });
    }

    const result = await prisma.$transaction(async (tx) => {
      const product = await tx.product.create({
        data: {
          sku: sku.trim().toUpperCase(),
          name: name.trim(),
          brand: brand || null,
          size: size || null,
          color: color || null,
          categoryId,
          costPrice: Number(costPrice),
          sellingPrice: Number(sellingPrice),
          reorderLevel: Number(reorderLevel)
        },
        include: { category: true }
      });

      const openingQty = Number(initialStock || 0);
      if (openingQty > 0) {
        await tx.stockLedger.create({
          data: {
            productId: product.id,
            type: 'IN',
            quantity: openingQty,
            referenceNo: 'OPENING-STOCK',
            createdById: req.user.id
          }
        });
      }

      await tx.auditLog.create({
        data: {
          userId: req.user.id,
          action: `Added Product ${product.sku} (${product.name})${
            openingQty > 0 ? ` with Opening Stock: ${openingQty}` : ''
          }`,
          tableName: 'Product',
          recordId: product.id
        }
      });

      return { ...product, currentStock: openingQty };
    });

    res.status(201).json({ message: 'Product created successfully', product: result });
  } catch (err) {
    if (err.code === 'P2002') {
      return res.status(400).json({ message: 'A product with this SKU already exists' });
    }
    res.status(500).json({ message: 'Failed to create product', error: err.message });
  }
};

// 5. UPDATE PRODUCT DETAILS (Prices, Reorder Level, Name, Variants)
const updateProduct = async (req, res) => {
  try {
    const { id } = req.params;
    const { name, brand, size, color, categoryId, costPrice, sellingPrice, reorderLevel } =
      req.body;

    const updated = await prisma.product.update({
      where: { id },
      data: {
        ...(name ? { name: name.trim() } : {}),
        brand: brand !== undefined ? brand || null : undefined,
        size: size !== undefined ? size || null : undefined,
        color: color !== undefined ? color || null : undefined,
        ...(categoryId ? { categoryId } : {}),
        ...(costPrice !== undefined ? { costPrice: Number(costPrice) } : {}),
        ...(sellingPrice !== undefined ? { sellingPrice: Number(sellingPrice) } : {}),
        ...(reorderLevel !== undefined ? { reorderLevel: Number(reorderLevel) } : {})
      },
      include: { category: true }
    });

    await prisma.auditLog.create({
      data: {
        userId: req.user.id,
        action: `Updated Product ${updated.sku} (${updated.name}) | Sell: LKR ${updated.sellingPrice}`,
        tableName: 'Product',
        recordId: updated.id
      }
    });

    res.json({ message: 'Product updated successfully', product: updated });
  } catch (err) {
    res.status(400).json({ message: 'Failed to update product', error: err.message });
  }
};

// 6. MANUAL STOCK ADJUSTMENT (IN / OUT with Audit Trail & Negative Stock Protection)
const adjustStock = async (req, res) => {
  try {
    const { productId, type, quantity, referenceNo } = req.body;
    const qty = Number(quantity);

    if (!productId || !['IN', 'OUT'].includes(type) || qty <= 0) {
      return res.status(400).json({ message: 'Invalid stock adjustment parameters' });
    }

    const result = await prisma.$transaction(async (tx) => {
      const product = await tx.product.findUnique({ where: { id: productId } });
      if (!product) throw new Error('Product not found');

      if (type === 'OUT') {
        const agg = await tx.stockLedger.groupBy({
          by: ['type'],
          where: { productId },
          _sum: { quantity: true }
        });
        let currentStock = 0;
        agg.forEach((r) => {
          if (r.type === 'IN') currentStock += r._sum.quantity || 0;
          if (r.type === 'OUT') currentStock -= r._sum.quantity || 0;
        });

        if (currentStock < qty) {
          throw new Error(`Cannot deduct ${qty} units. Current stock is only ${currentStock}.`);
        }
      }

      const ledgerEntry = await tx.stockLedger.create({
        data: {
          productId,
          type,
          quantity: qty,
          referenceNo: referenceNo || 'Manual Stock Audit',
          createdById: req.user.id
        }
      });

      await tx.auditLog.create({
        data: {
          userId: req.user.id,
          action: `Stock ${type === 'IN' ? '+' : '-'}${qty} on ${product.sku} (${product.name}) | Ref: ${
            referenceNo || 'Manual Stock Audit'
          }`,
          tableName: 'StockLedger',
          recordId: ledgerEntry.id
        }
      });

      return ledgerEntry;
    });

    res.status(201).json({ message: 'Stock adjusted successfully', entry: result });
  } catch (err) {
    res.status(400).json({ message: err.message || 'Stock adjustment failed' });
  }
};

module.exports = {
  getCategories,
  createCategory,
  getProducts,
  createProduct,
  updateProduct,
  adjustStock
};
