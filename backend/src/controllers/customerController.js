const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

const createCustomer = async (req, res) => {
  try {
    const { name, phone, email, address } = req.body;
    const customer = await prisma.customer.create({
      data: { name, phone, email, address }
    });
    res.status(201).json({ message: 'Customer registered successfully', customer });
  } catch (err) {
    res.status(500).json({ message: 'Failed to register customer', error: err.message });
  }
};

const getCustomers = async (req, res) => {
  try {
    const customers = await prisma.customer.findMany({
      include: {
        invoices: { orderBy: { createdAt: 'desc' }, take: 10 },
        payments: { orderBy: { paidAt: 'desc' } }
      },
      orderBy: { name: 'asc' }
    });
    res.json({ customers });
  } catch (err) {
    res.status(500).json({ message: 'Failed to load customers', error: err.message });
  }
};

const settleCustomerCredit = async (req, res) => {
  try {
    const { id } = req.params;
    const { paymentMethod, notes } = req.body;
    const payAmount = Number(req.body.amount);

    if (payAmount <= 0) return res.status(400).json({ message: 'Invalid payment amount' });

    const result = await prisma.$transaction(async (tx) => {
      const customer = await tx.customer.findUnique({ where: { id } });
      if (!customer) throw new Error('Customer not found');

      const actualPaid = Math.min(payAmount, Number(customer.creditBalance));
      if (actualPaid <= 0) throw new Error('Customer has no outstanding credit balance');

      const receiptNo = `CPR-${Date.now().toString().slice(-6)}`;
      const payment = await tx.customerPayment.create({
        data: {
          receiptNo,
          customerId: id,
          amount: actualPaid,
          paymentMethod: paymentMethod || 'Cash',
          notes: notes || 'Credit balance settlement'
        }
      });

      const updatedCustomer = await tx.customer.update({
        where: { id },
        data: { creditBalance: { decrement: actualPaid } }
      });

      await tx.auditLog.create({
        data: {
          userId: req.user.id,
          action: `Received LKR ${actualPaid} (${receiptNo}) from customer ${customer.name}`,
          tableName: 'CustomerPayment',
          recordId: payment.id
        }
      });

      return { customer: updatedCustomer, payment };
    });

    res.json({ message: 'Customer credit payment recorded!', ...result });
  } catch (err) {
    res.status(400).json({ message: err.message || 'Credit settlement failed' });
  }
};

const getCustomerPayments = async (req, res) => {
  try {
    const payments = await prisma.customerPayment.findMany({
      include: { customer: true },
      orderBy: { paidAt: 'desc' }
    });
    res.json({ payments });
  } catch (err) {
    res.status(500).json({ message: 'Failed to fetch customer payments', error: err.message });
  }
};

module.exports = {
  createCustomer,
  getCustomers,
  settleCustomerCredit,
  getCustomerPayments
};