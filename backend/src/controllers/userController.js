const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');
const prisma = new PrismaClient();

const DEFAULT_PERMISSIONS = {
  ADMIN: ['DASHBOARD', 'POS', 'INVENTORY', 'INVOICES', 'CUSTOMERS', 'RETURNS', 'SUPPLIERS', 'REPORTS', 'STAFF'],
  MANAGER: ['DASHBOARD', 'POS', 'INVENTORY', 'INVOICES', 'CUSTOMERS', 'RETURNS', 'SUPPLIERS', 'REPORTS'],
  CASHIER: ['POS', 'INVOICES', 'RETURNS', 'CUSTOMERS']
};

// 1. GET ALL STAFF USERS
const getUsers = async (req, res) => {
  try {
    const users = await prisma.user.findMany({
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        permissions: true,
        isActive: true,
        createdAt: true,
        _count: {
          select: {
            invoices: true,
            stockLogs: true,
            auditLogs: true
          }
        }
      },
      orderBy: { createdAt: 'asc' }
    });
    res.json({ users });
  } catch (err) {
    res.status(500).json({ message: 'Failed to load staff accounts', error: err.message });
  }
};

// 2. CREATE NEW STAFF ACCOUNT WITH ASSIGNED SECTIONS
const createUser = async (req, res) => {
  try {
    const { name, email, password, role = 'CASHIER', permissions } = req.body;
    if (!name || !email || !password) {
      return res.status(400).json({ message: 'Name, email, and password are required' });
    }

    const existing = await prisma.user.findUnique({
      where: { email: email.trim().toLowerCase() }
    });
    if (existing) {
      return res.status(400).json({ message: 'An account with this email already exists' });
    }

    const validRole = ['ADMIN', 'MANAGER', 'CASHIER'].includes(role) ? role : 'CASHIER';
    const assignedPerms =
      Array.isArray(permissions) && permissions.length > 0
        ? permissions
        : DEFAULT_PERMISSIONS[validRole];

    const passwordHash = await bcrypt.hash(password, 10);

    const newUser = await prisma.user.create({
      data: {
        name: name.trim(),
        email: email.trim().toLowerCase(),
        passwordHash,
        role: validRole,
        permissions: assignedPerms,
        isActive: true
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        permissions: true,
        isActive: true,
        createdAt: true
      }
    });

    await prisma.auditLog.create({
      data: {
        userId: req.user.id,
        action: `Created Staff: ${newUser.name} (${newUser.role}) | Sections: ${assignedPerms.join(', ')}`,
        tableName: 'User',
        recordId: newUser.id
      }
    });

    res.status(201).json({ message: 'Staff account created successfully', user: newUser });
  } catch (err) {
    res.status(500).json({ message: 'Failed to create staff account', error: err.message });
  }
};

// 3. UPDATE STAFF PROFILE, ROLE, ASSIGNED SECTIONS, STATUS, OR PASSWORD
const updateUser = async (req, res) => {
  try {
    const { id } = req.params;
    const { name, email, role, permissions, isActive, newPassword } = req.body;

    if (id === req.user.id && isActive === false) {
      return res.status(400).json({ message: 'You cannot deactivate your own Admin account' });
    }

    const updateData = {};
    if (name && name.trim()) updateData.name = name.trim();
    if (email && email.trim()) updateData.email = email.trim().toLowerCase();
    if (role && ['ADMIN', 'MANAGER', 'CASHIER'].includes(role)) {
      updateData.role = role;
    }
    if (Array.isArray(permissions)) {
      updateData.permissions = permissions;
    }
    if (typeof isActive === 'boolean') {
      updateData.isActive = isActive;
    }
    if (newPassword && newPassword.trim().length >= 6) {
      updateData.passwordHash = await bcrypt.hash(newPassword.trim(), 10);
    }

    const updated = await prisma.user.update({
      where: { id },
      data: updateData,
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        permissions: true,
        isActive: true
      }
    });

    await prisma.auditLog.create({
      data: {
        userId: req.user.id,
        action: `Updated Staff ${updated.name} (${updated.role}) | Sections: ${(updated.permissions || []).join(', ')}`,
        tableName: 'User',
        recordId: updated.id
      }
    });

    res.json({ message: 'Staff account updated', user: updated });
  } catch (err) {
    res.status(400).json({ message: 'Failed to update staff account', error: err.message });
  }
};

// 4. GET FULL SYSTEM AUDIT LOGS
const getAuditLogs = async (req, res) => {
  try {
    const logs = await prisma.auditLog.findMany({
      include: {
        user: {
          select: { name: true, email: true, role: true }
        }
      },
      orderBy: { timestamp: 'desc' },
      take: 150
    });
    res.json({ logs });
  } catch (err) {
    res.status(500).json({ message: 'Failed to load audit logs', error: err.message });
  }
};

module.exports = {
  getUsers,
  createUser,
  updateUser,
  getAuditLogs
};
