const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

// Create POS Invoice & Deduct Stock Atomically
const createInvoice = async (req, res) => {
  try {
    const { customerName, items } = req.body;
    const userId = req.user.id;

    if (!items || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ message: 'Invoice must contain at least one item.' });
    }

    const invoiceNumber = `INV-${Date.now()}`;

    const createdInvoice = await prisma.$transaction(async (tx) => {
      let totalAmount = 0;
      const preparedItems = [];

      for (const item of items) {
        if (!item.productId || !item.quantity || item.quantity <= 0) {
          throw new Error('INVALID_ITEM_DATA');
        }

        const product = await tx.product.findUnique({
          where: { id: item.productId },
          include: { stockLogs: true }
        });

        if (!product) {
          throw new Error(`PRODUCT_NOT_FOUND:${item.productId}`);
        }

        const currentStock = product.stockLogs.reduce((sum, log) => {
          return log.type === 'IN' ? sum + log.quantity : sum - log.quantity;
        }, 0);

        if (currentStock < item.quantity) {
          throw new Error(`INSUFFICIENT_STOCK:${product.name} (Available: ${currentStock})`);
        }

        const unitPrice = Number(product.sellingPrice);
        const subtotal = unitPrice * Number(item.quantity);
        totalAmount += subtotal;

        preparedItems.push({
          productId: product.id,
          quantity: Number(item.quantity),
          unitPrice,
          subtotal
        });
      }

      // 1. Create Invoice and Items
      const invoice = await tx.invoice.create({
        data: {
          invoiceNumber,
          customerName: customerName || 'Walk-in Customer',
          totalAmount,
          createdById: userId,
          items: {
            create: preparedItems
          }
        },
        include: {
          items: { include: { product: { select: { name: true, sku: true } } } },
          createdBy: { select: { name: true, email: true } }
        }
      });

      // 2. Record Stock OUT in StockLedger for each sold item
      for (const item of preparedItems) {
        await tx.stockLedger.create({
          data: {
            productId: item.productId,
            type: 'OUT',
            quantity: item.quantity,
            referenceNo: invoiceNumber,
            createdById: userId
          }
        });
      }

      // 3. Create Audit Log entry
      await tx.auditLog.create({
        data: {
          userId,
          action: `CREATED_INVOICE (${invoiceNumber} - Total: ${totalAmount})`,
          tableName: 'Invoice',
          recordId: invoice.id
        }
      });

      return invoice;
    });

    res.status(201).json({
      message: 'Invoice created and stock updated successfully',
      invoice: createdInvoice
    });
  } catch (error) {
    if (error.message === 'INVALID_ITEM_DATA') {
      return res.status(400).json({ message: 'Each item requires a valid productId and positive quantity.' });
    }
    if (error.message.startsWith('PRODUCT_NOT_FOUND:')) {
      return res.status(404).json({ message: `Product not found: ${error.message.split(':')[1]}` });
    }
    if (error.message.startsWith('INSUFFICIENT_STOCK:')) {
      return res.status(400).json({ message: `Insufficient stock for ${error.message.split(':')[1]}` });
    }
    res.status(500).json({ message: 'Error creating invoice', error: error.message });
  }
};

// Get All Invoices
const getInvoices = async (req, res) => {
  try {
    const invoices = await prisma.invoice.findMany({
      include: {
        items: { include: { product: { select: { name: true, sku: true } } } },
        createdBy: { select: { name: true } }
      },
      orderBy: { createdAt: 'desc' }
    });
    res.status(200).json({ invoices });
  } catch (error) {
    res.status(500).json({ message: 'Error fetching invoices', error: error.message });
  }
};

// Get Dashboard Analytics Summary
const getDashboardStats = async (req, res) => {
  try {
    const [invoices, products, recentLogs] = await Promise.all([
      prisma.invoice.findMany({
        include: { items: { include: { product: { select: { costPrice: true } } } } }
      }),
      prisma.product.findMany({
        include: { stockLogs: { select: { type: true, quantity: true } } }
      }),
      prisma.auditLog.findMany({
        take: 10,
        orderBy: { timestamp: 'desc' },
        include: { user: { select: { name: true, role: true } } }
      })
    ]);

    let totalRevenue = 0;
    let totalCost = 0;

    invoices.forEach((inv) => {
      totalRevenue += Number(inv.totalAmount);
      inv.items.forEach((item) => {
        totalCost += Number(item.product.costPrice) * item.quantity;
      });
    });

    const lowStockProducts = [];
    products.forEach((prod) => {
      const stock = prod.stockLogs.reduce((sum, log) => {
        return log.type === 'IN' ? sum + log.quantity : sum - log.quantity;
      }, 0);

      if (stock <= prod.reorderLevel) {
        lowStockProducts.push({
          id: prod.id,
          sku: prod.sku,
          name: prod.name,
          currentStock: stock,
          reorderLevel: prod.reorderLevel
        });
      }
    });

    res.status(200).json({
      summary: {
        totalRevenue,
        estimatedProfit: totalRevenue - totalCost,
        totalInvoices: invoices.length,
        totalProducts: products.length,
        lowStockCount: lowStockProducts.length
      },
      lowStockProducts,
      recentLogs
    });
  } catch (error) {
    res.status(500).json({ message: 'Error fetching dashboard analytics', error: error.message });
  }
};

module.exports = { createInvoice, getInvoices, getDashboardStats };