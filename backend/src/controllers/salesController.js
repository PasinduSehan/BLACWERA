const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

// 1. CREATE POS INVOICE (With Discounts, VAT/Tax, Cash/Card/Credit & Customer Balance Update)
const createInvoice = async (req, res) => {
  try {
    const {
      customerId,
      customerName,
      items,
      discountAmount = 0,
      taxAmount = 0,
      paidAmount,
      paymentMethod = 'Cash'
    } = req.body;

    if (!items || items.length === 0) {
      return res.status(400).json({ message: 'Cart cannot be empty' });
    }

    const result = await prisma.$transaction(async (tx) => {
      let subtotal = 0;
      const invoiceItemsData = [];

      for (const item of items) {
        const product = await tx.product.findUnique({ where: { id: item.productId } });
        if (!product) throw new Error('Product not found');

        const stockAgg = await tx.stockLedger.groupBy({
          by: ['type'],
          where: { productId: item.productId },
          _sum: { quantity: true }
        });

        let currentStock = 0;
        stockAgg.forEach((s) => {
          if (s.type === 'IN') currentStock += s._sum.quantity || 0;
          if (s.type === 'OUT') currentStock -= s._sum.quantity || 0;
        });

        if (currentStock < item.quantity) {
          throw new Error(`Insufficient stock for ${product.name}. Available: ${currentStock}`);
        }

        const lineSubtotal = Number(product.sellingPrice) * Number(item.quantity);
        subtotal += lineSubtotal;

        invoiceItemsData.push({
          productId: product.id,
          quantity: Number(item.quantity),
          unitPrice: product.sellingPrice,
          subtotal: lineSubtotal
        });
      }

      const discount = Math.min(Math.max(Number(discountAmount) || 0, 0), subtotal);
      const tax = Math.max(Number(taxAmount) || 0, 0);
      const totalAmount = Math.max(subtotal - discount + tax, 0);

      const paid =
        paidAmount !== undefined && paidAmount !== null
          ? Math.min(Math.max(Number(paidAmount), 0), totalAmount)
          : paymentMethod === 'Credit'
          ? 0
          : totalAmount;
      const creditDue = Math.max(totalAmount - paid, 0);

      if (creditDue > 0 && !customerId) {
        throw new Error('Please select or register a Customer to record a Credit / Partial sale.');
      }

      let resolvedCustomerName = customerName || 'Walk-in Customer';
      if (customerId) {
        const cust = await tx.customer.findUnique({ where: { id: customerId } });
        if (cust) resolvedCustomerName = cust.name;
      }

      const invoiceNumber = `INV-${Date.now().toString().slice(-6)}`;

      const invoice = await tx.invoice.create({
        data: {
          invoiceNumber,
          customerId: customerId || null,
          customerName: resolvedCustomerName,
          subtotal,
          discountAmount: discount,
          taxAmount: tax,
          totalAmount,
          paidAmount: paid,
          paymentMethod,
          createdById: req.user.id,
          items: { create: invoiceItemsData }
        },
        include: {
          items: { include: { product: true } },
          createdBy: { select: { name: true } },
          customer: true
        }
      });

      for (const item of invoiceItemsData) {
        await tx.stockLedger.create({
          data: {
            productId: item.productId,
            type: 'OUT',
            quantity: item.quantity,
            referenceNo: invoiceNumber,
            createdById: req.user.id
          }
        });
      }

      if (customerId) {
        await tx.customer.update({
          where: { id: customerId },
          data: {
            totalSpent: { increment: totalAmount },
            ...(creditDue > 0 ? { creditBalance: { increment: creditDue } } : {})
          }
        });
      }

      await tx.auditLog.create({
        data: {
          userId: req.user.id,
          action: `Created Invoice ${invoiceNumber} (Total: LKR ${totalAmount}, Paid: LKR ${paid}, Due: LKR ${creditDue})`,
          tableName: 'Invoice',
          recordId: invoice.id
        }
      });

      return invoice;
    });

    res.status(201).json({ message: 'Invoice generated successfully', invoice: result });
  } catch (err) {
    res.status(400).json({ message: err.message || 'Invoice creation failed' });
  }
};

// 2. GET ALL INVOICES (Includes items, returns, customer & cashier info)
const getInvoices = async (req, res) => {
  try {
    const invoices = await prisma.invoice.findMany({
      include: {
        items: { include: { product: true } },
        returns: true,
        customer: true,
        createdBy: { select: { name: true } }
      },
      orderBy: { createdAt: 'desc' }
    });
    res.json({ invoices });
  } catch (err) {
    res.status(500).json({ message: 'Failed to load invoices', error: err.message });
  }
};

// 3. CREATE SMART SALES RETURN (Double-Return Protection & Good vs Damaged Stock)
const createSalesReturn = async (req, res) => {
  try {
    const {
      invoiceId,
      productId,
      quantity,
      condition = 'GOOD',
      refundMethod = 'Cash',
      reason
    } = req.body;

    const returnQty = Number(quantity);
    if (!invoiceId || !productId || returnQty <= 0) {
      return res.status(400).json({ message: 'Invalid return request details' });
    }

    const result = await prisma.$transaction(async (tx) => {
      const invoice = await tx.invoice.findUnique({
        where: { id: invoiceId },
        include: {
          items: { include: { product: true } },
          returns: true,
          customer: true
        }
      });

      if (!invoice) throw new Error('Invoice not found');

      const purchasedItem = invoice.items.find((i) => i.productId === productId);
      if (!purchasedItem) {
        throw new Error('This product was not purchased on the selected invoice');
      }

      // Double-Return Protection
      const alreadyReturnedQty = invoice.returns
        .filter((r) => r.productId === productId)
        .reduce((sum, r) => sum + r.quantity, 0);

      const maxReturnable = purchasedItem.quantity - alreadyReturnedQty;
      if (maxReturnable <= 0) {
        throw new Error('All units of this item have already been returned.');
      }
      if (returnQty > maxReturnable) {
        throw new Error(
          `Cannot return ${returnQty} units. Only ${maxReturnable} unit(s) remaining returnable.`
        );
      }

      const refundAmount = Number(purchasedItem.unitPrice) * returnQty;
      const returnNumber = `RET-${Date.now().toString().slice(-6)}`;

      const salesReturn = await tx.salesReturn.create({
        data: {
          returnNumber,
          invoiceId,
          productId,
          quantity: returnQty,
          condition,
          refundMethod,
          refundAmount,
          reason:
            reason || (condition === 'DAMAGED' ? 'Damaged / Defective item' : 'Customer return')
        },
        include: {
          invoice: true
        }
      });

      // Only add back to sellable inventory if item is in GOOD condition
      if (condition === 'GOOD') {
        await tx.stockLedger.create({
          data: {
            productId,
            type: 'IN',
            quantity: returnQty,
            referenceNo: returnNumber,
            createdById: req.user.id
          }
        });
      }

      // Adjust Customer Credit Balance or Total Spent
      if (refundMethod === 'Credit Adjustment' && invoice.customerId && invoice.customer) {
        const creditDeduct = Math.min(refundAmount, Number(invoice.customer.creditBalance));
        if (creditDeduct > 0) {
          await tx.customer.update({
            where: { id: invoice.customerId },
            data: {
              creditBalance: { decrement: creditDeduct },
              totalSpent: { decrement: refundAmount }
            }
          });
        }
      } else if (invoice.customerId) {
        await tx.customer.update({
          where: { id: invoice.customerId },
          data: {
            totalSpent: { decrement: refundAmount }
          }
        });
      }

      await tx.auditLog.create({
        data: {
          userId: req.user.id,
          action: `Processed Return ${returnNumber} (${returnQty}x ${purchasedItem.product.name} - ${condition}) | Refund: LKR ${refundAmount} via ${refundMethod}`,
          tableName: 'SalesReturn',
          recordId: salesReturn.id
        }
      });

      return {
        ...salesReturn,
        productName: purchasedItem.product.name,
        unitPrice: Number(purchasedItem.unitPrice)
      };
    });

    res.status(201).json({ message: 'Sales return processed successfully', salesReturn: result });
  } catch (err) {
    res.status(400).json({ message: err.message || 'Failed to process return' });
  }
};

// 4. GET ALL SALES RETURNS
const getReturns = async (req, res) => {
  try {
    const returns = await prisma.salesReturn.findMany({
      include: {
        invoice: {
          include: {
            items: { include: { product: true } }
          }
        }
      },
      orderBy: { createdAt: 'desc' }
    });

    const formatted = returns.map((r) => {
      const matchedItem = r.invoice?.items?.find((it) => it.productId === r.productId);
      return {
        ...r,
        productName: matchedItem?.product?.name || 'Returned Product',
        unitPrice: matchedItem ? Number(matchedItem.unitPrice) : Number(r.refundAmount) / r.quantity
      };
    });

    res.json({ returns: formatted });
  } catch (err) {
    res.status(500).json({ message: 'Failed to load returns', error: err.message });
  }
};

// 5. EXPENSES & FINANCIAL ANALYTICS
const createExpense = async (req, res) => {
  try {
    const { title, category, amount, notes } = req.body;
    const expense = await prisma.expense.create({
      data: {
        title,
        category: category || 'Operational',
        amount: Number(amount),
        notes
      }
    });
    res.status(201).json({ message: 'Expense recorded', expense });
  } catch (err) {
    res.status(500).json({ message: 'Failed to record expense', error: err.message });
  }
};

const getExpenses = async (req, res) => {
  try {
    const expenses = await prisma.expense.findMany({
      orderBy: { expenseDate: 'desc' }
    });
    res.json({ expenses });
  } catch (err) {
    res.status(500).json({ message: 'Failed to load expenses', error: err.message });
  }
};

const getFinancialSummary = async (req, res) => {
  try {
    const [
      invoices,
      returns,
      expenses,
      products,
      stockLogs,
      supplierPayments,
      capitalEntries,
      customerPayments
    ] = await Promise.all([
      prisma.invoice.findMany({ include: { items: { include: { product: true } } } }),
      prisma.salesReturn.findMany(),
      prisma.expense.findMany(),
      prisma.product.findMany(),
      prisma.stockLedger.findMany(),
      prisma.supplierPayment.findMany({ include: { supplier: true } }),
      prisma.capitalEntry.findMany(),
      prisma.customerPayment.findMany({ include: { customer: true } })
    ]);

    const grossSales = invoices.reduce((sum, inv) => sum + Number(inv.totalAmount), 0);
    const totalCashSales = invoices.reduce(
      (sum, inv) => sum + Number(inv.paidAmount ?? inv.totalAmount),
      0
    );
    const totalReturns = returns.reduce((sum, r) => sum + Number(r.refundAmount), 0);
    const cashRefunds = returns
      .filter((r) => r.refundMethod !== 'Credit Adjustment')
      .reduce((sum, r) => sum + Number(r.refundAmount), 0);
    const netRevenue = grossSales - totalReturns;
    const totalExpenses = expenses.reduce((sum, e) => sum + Number(e.amount), 0);
    const totalSupplierPaid = supplierPayments.reduce((sum, sp) => sum + Number(sp.amount), 0);
    const totalCapital = capitalEntries.reduce((sum, c) => sum + Number(c.amount), 0);
    const totalCreditCollected = customerPayments.reduce((sum, cp) => sum + Number(cp.amount), 0);

    let cogs = 0;
    invoices.forEach((inv) => {
      inv.items.forEach((item) => {
        cogs += Number(item.product?.costPrice || 0) * item.quantity;
      });
    });

    const grossProfit = netRevenue - cogs;
    const netProfit = grossProfit - totalExpenses;

    // Master Cash Book Ledger Entries
    const cashBook = [
      ...capitalEntries.map((c) => ({
        id: `cap-${c.id}`,
        date: c.createdAt,
        reference: 'CAPITAL',
        description: c.title,
        type: 'IN',
        amount: Number(c.amount)
      })),
      ...invoices
        .filter((inv) => Number(inv.paidAmount ?? inv.totalAmount) > 0)
        .map((inv) => ({
          id: `inv-${inv.id}`,
          date: inv.createdAt,
          reference: inv.invoiceNumber,
          description: `POS Sale (${inv.customerName}) - ${inv.paymentMethod}`,
          type: 'IN',
          amount: Number(inv.paidAmount ?? inv.totalAmount)
        })),
      ...customerPayments.map((cp) => ({
        id: `cpr-${cp.id}`,
        date: cp.paidAt,
        reference: cp.receiptNo,
        description: `Customer Credit Settlement (${cp.customer?.name || 'Customer'})`,
        type: 'IN',
        amount: Number(cp.amount)
      })),
      ...returns
        .filter((r) => r.refundMethod !== 'Credit Adjustment' && Number(r.refundAmount) > 0)
        .map((r) => ({
          id: `ret-${r.id}`,
          date: r.createdAt,
          reference: r.returnNumber,
          description: `Cash Refund (${r.condition})`,
          type: 'OUT',
          amount: Number(r.refundAmount)
        })),
      ...expenses.map((e) => ({
        id: `exp-${e.id}`,
        date: e.expenseDate,
        reference: 'EXPENSE',
        description: `${e.title} (${e.category})`,
        type: 'OUT',
        amount: Number(e.amount)
      })),
      ...supplierPayments.map((sp) => ({
        id: `sup-${sp.id}`,
        date: sp.paidAt,
        reference: sp.voucherNo,
        description: `Supplier Payment (${sp.supplier?.name || 'Supplier'})`,
        type: 'OUT',
        amount: Number(sp.amount)
      }))
    ].sort((a, b) => new Date(b.date) - new Date(a.date));

    const cashInHand = cashBook.reduce(
      (bal, entry) => (entry.type === 'IN' ? bal + entry.amount : bal - entry.amount),
      0
    );

    res.json({
      grossSales,
      totalCashSales,
      totalReturns,
      cashRefunds,
      netRevenue,
      cogs,
      grossProfit,
      totalExpenses,
      netProfit,
      totalCapital,
      totalCreditCollected,
      totalSupplierPaid,
      cashInHand,
      cashBook,
      recentInvoices: invoices.slice(0, 8),
      productsCount: products.length,
      stockMovementsCount: stockLogs.length
    });
  } catch (err) {
    res.status(500).json({ message: 'Failed to calculate financials', error: err.message });
  }
};

// 8. GET DASHBOARD STATS & RECENT AUDIT LOGS
const getDashboardStats = async (req, res) => {
  try {
    const [invoices, returns, products, stockGroups, recentLogs] = await Promise.all([
      prisma.invoice.findMany({ include: { items: { include: { product: true } } } }),
      prisma.salesReturn.findMany(),
      prisma.product.findMany(),
      prisma.stockLedger.groupBy({
        by: ['productId', 'type'],
        _sum: { quantity: true }
      }),
      prisma.auditLog.findMany({
        include: { user: { select: { name: true, role: true } } },
        orderBy: { timestamp: 'desc' },
        take: 10
      })
    ]);

    const stockMap = {};
    stockGroups.forEach((row) => {
      if (!stockMap[row.productId]) stockMap[row.productId] = 0;
      if (row.type === 'IN') stockMap[row.productId] += row._sum.quantity || 0;
      if (row.type === 'OUT') stockMap[row.productId] -= row._sum.quantity || 0;
    });

    let lowStockCount = 0;
    products.forEach((p) => {
      const current = stockMap[p.id] || 0;
      if (current <= p.reorderLevel) lowStockCount += 1;
    });

    const grossSales = invoices.reduce((sum, inv) => sum + Number(inv.totalAmount || 0), 0);
    const totalRefunds = returns.reduce((sum, r) => sum + Number(r.refundAmount || 0), 0);
    const totalRevenue = Math.max(grossSales - totalRefunds, 0);

    let cogs = 0;
    invoices.forEach((inv) => {
      (inv.items || []).forEach((item) => {
        cogs += Number(item.product?.costPrice || 0) * item.quantity;
      });
    });

    returns.forEach((r) => {
      if ((r.condition || 'GOOD') === 'GOOD') {
        const prod = products.find((p) => p.id === r.productId);
        if (prod) cogs -= Number(prod.costPrice || 0) * r.quantity;
      }
    });

    const estimatedProfit = totalRevenue - Math.max(cogs, 0);

    res.json({
      summary: {
        totalRevenue,
        estimatedProfit,
        totalInvoices: invoices.length,
        totalProducts: products.length,
        lowStockCount
      },
      recentLogs
    });
  } catch (err) {
    res.status(500).json({ message: 'Failed to load dashboard stats', error: err.message });
  }
};

// 9. ADD BUSINESS CAPITAL / CASH INJECTION
const addCapitalEntry = async (req, res) => {
  try {
    const { title, amount, notes } = req.body;
    if (!title || !amount || Number(amount) <= 0) {
      return res.status(400).json({ message: 'Valid capital title and amount are required' });
    }

    const entry = await prisma.capitalEntry.create({
      data: {
        title: title.trim(),
        amount: Number(amount),
        notes: notes || null
      }
    });

    await prisma.auditLog.create({
      data: {
        userId: req.user.id,
        action: `Added Capital Deposit: ${entry.title} (LKR ${Number(amount).toLocaleString()})`,
        tableName: 'CapitalEntry',
        recordId: entry.id
      }
    });

    res.status(201).json({ message: 'Capital entry recorded', entry });
  } catch (err) {
    res.status(500).json({ message: 'Failed to add capital entry', error: err.message });
  }
};

// 10. GET ALL CAPITAL ENTRIES
const getCapitalEntries = async (req, res) => {
  try {
    const entries = await prisma.capitalEntry.findMany({
      orderBy: { createdAt: 'desc' }
    });
    res.json({ entries });
  } catch (err) {
    res.status(500).json({ message: 'Failed to load capital entries', error: err.message });
  }
};

module.exports = {
  createInvoice,
  getInvoices,
  createSalesReturn,
  getReturns,
  createExpense,
  getExpenses,
  getFinancialSummary,
  getDashboardStats,
  addCapitalEntry,
  getCapitalEntries
};

