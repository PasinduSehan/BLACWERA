const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

const createSupplier = async (req, res) => {
  try {
    const { name, phone, email, address } = req.body;
    const supplier = await prisma.supplier.create({
      data: { name, phone, email, address }
    });
    res.status(201).json({ message: 'Supplier added successfully', supplier });
  } catch (err) {
    res.status(500).json({ message: 'Failed to create supplier', error: err.message });
  }
};

const getSuppliers = async (req, res) => {
  try {
    const suppliers = await prisma.supplier.findMany({
      include: {
        payments: { orderBy: { paidAt: 'desc' } }
      },
      orderBy: { name: 'asc' }
    });
    res.json({ suppliers });
  } catch (err) {
    res.status(500).json({ message: 'Failed to load suppliers', error: err.message });
  }
};

const createPurchaseOrder = async (req, res) => {
  try {
    const { supplierId, items, paidAmount, paymentMethod, notes } = req.body;
    if (!items || items.length === 0) {
      return res.status(400).json({ message: 'Please add at least one product to the GRN' });
    }

    const result = await prisma.$transaction(async (tx) => {
      let totalAmount = 0;
      const poItemsData = [];

      for (const item of items) {
        const qty = Number(item.quantity);
        const unitCost = Number(item.unitCost);
        const subtotal = qty * unitCost;
        totalAmount += subtotal;

        poItemsData.push({
          productId: item.productId,
          quantity: qty,
          unitCost,
          subtotal
        });
      }

      const paid = Math.min(Math.max(Number(paidAmount) || 0, 0), totalAmount);
      const unpaidDue = Math.max(totalAmount - paid, 0);
      const grnNumber = `GRN-${Date.now().toString().slice(-6)}`;

      const po = await tx.purchaseOrder.create({
        data: {
          grnNumber,
          supplierId,
          totalAmount,
          paidAmount: paid,
          notes,
          items: { create: poItemsData }
        },
        include: { supplier: true, items: { include: { product: true } }, payments: true }
      });

      if (paid > 0) {
        await tx.supplierPayment.create({
          data: {
            voucherNo: `SPV-${Date.now().toString().slice(-6)}`,
            supplierId,
            purchaseOrderId: po.id,
            amount: paid,
            paymentMethod: paymentMethod || 'Cash',
            notes: `Initial payment for ${grnNumber}`
          }
        });
      }

      for (const item of poItemsData) {
        await tx.stockLedger.create({
          data: {
            productId: item.productId,
            type: 'IN',
            quantity: item.quantity,
            referenceNo: grnNumber,
            createdById: req.user.id
          }
        });

        await tx.product.update({
          where: { id: item.productId },
          data: { costPrice: item.unitCost }
        });
      }

      if (unpaidDue > 0) {
        await tx.supplier.update({
          where: { id: supplierId },
          data: { payableBalance: { increment: unpaidDue } }
        });
      }

      await tx.auditLog.create({
        data: {
          userId: req.user.id,
          action: `Recorded GRN ${grnNumber} (Total: LKR ${totalAmount}, Paid: LKR ${paid}, Due: LKR ${unpaidDue})`,
          tableName: 'PurchaseOrder',
          recordId: po.id
        }
      });

      return await tx.purchaseOrder.findUnique({
        where: { id: po.id },
        include: { supplier: true, items: { include: { product: true } }, payments: true }
      });
    });

    res.status(201).json({ message: 'GRN recorded & stock updated!', purchaseOrder: result });
  } catch (err) {
    res.status(500).json({ message: 'Failed to create GRN', error: err.message });
  }
};

const getPurchaseOrders = async (req, res) => {
  try {
    const purchaseOrders = await prisma.purchaseOrder.findMany({
      include: {
        supplier: true,
        items: { include: { product: true } },
        payments: { orderBy: { paidAt: 'asc' } }
      },
      orderBy: { createdAt: 'desc' }
    });
    res.json({ purchaseOrders });
  } catch (err) {
    res.status(500).json({ message: 'Failed to fetch purchase orders', error: err.message });
  }
};

const settleSupplierPayment = async (req, res) => {
  try {
    const { id } = req.params;
    const { purchaseOrderId, paymentMethod, notes } = req.body;
    const payAmount = Number(req.body.amount);

    if (payAmount <= 0) return res.status(400).json({ message: 'Invalid payment amount' });

    const result = await prisma.$transaction(async (tx) => {
      const supplier = await tx.supplier.findUnique({ where: { id } });
      if (!supplier) throw new Error('Supplier not found');

      let actualPaid = payAmount;
      let targetGrnNumber = 'General Account';

      if (purchaseOrderId) {
        const po = await tx.purchaseOrder.findUnique({ where: { id: purchaseOrderId } });
        if (!po) throw new Error('Purchase order not found');

        const remainingGrnDue = Math.max(Number(po.totalAmount) - Number(po.paidAmount), 0);
        actualPaid = Math.min(payAmount, remainingGrnDue);
        targetGrnNumber = po.grnNumber;

        await tx.purchaseOrder.update({
          where: { id: purchaseOrderId },
          data: { paidAmount: { increment: actualPaid } }
        });
      } else {
        actualPaid = Math.min(payAmount, Number(supplier.payableBalance));
      }

      const voucherNo = `SPV-${Date.now().toString().slice(-6)}`;
      const payment = await tx.supplierPayment.create({
        data: {
          voucherNo,
          supplierId: id,
          purchaseOrderId: purchaseOrderId || null,
          amount: actualPaid,
          paymentMethod: paymentMethod || 'Cash',
          notes: notes || `Balance settlement for ${targetGrnNumber}`
        }
      });

      const newBalance = Math.max(Number(supplier.payableBalance) - actualPaid, 0);
      const updatedSupplier = await tx.supplier.update({
        where: { id },
        data: { payableBalance: newBalance }
      });

      await tx.auditLog.create({
        data: {
          userId: req.user.id,
          action: `Paid LKR ${actualPaid} (${voucherNo}) to ${supplier.name} for ${targetGrnNumber}`,
          tableName: 'SupplierPayment',
          recordId: payment.id
        }
      });

      return { supplier: updatedSupplier, payment };
    });

    res.json({ message: 'Supplier balance payment recorded!', ...result });
  } catch (err) {
    res.status(400).json({ message: err.message || 'Payment failed' });
  }
};

const getSupplierPayments = async (req, res) => {
  try {
    const payments = await prisma.supplierPayment.findMany({
      include: {
        supplier: true,
        purchaseOrder: true
      },
      orderBy: { paidAt: 'desc' }
    });
    res.json({ payments });
  } catch (err) {
    res.status(500).json({ message: 'Failed to load supplier payments', error: err.message });
  }
};

module.exports = {
  createSupplier,
  getSuppliers,
  createPurchaseOrder,
  getPurchaseOrders,
  settleSupplierPayment,
  getSupplierPayments
};
