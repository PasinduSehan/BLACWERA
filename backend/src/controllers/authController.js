const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

const prisma = new PrismaClient();
const JWT_SECRET = process.env.JWT_SECRET || 'blacwera_super_secret_jwt_key_2026';

const register = async (req, res) => {
  try {
    const { name, email, password, role } = req.body;
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) return res.status(400).json({ message: 'User with this email already exists' });

    const passwordHash = await bcrypt.hash(password, 10);
    const user = await prisma.user.create({
      data: { name, email, passwordHash, role: role || 'CASHIER', isActive: true },
      select: { id: true, name: true, email: true, role: true, isActive: true, avatarUrl: true }
    });

    res.status(201).json({ message: 'Staff account created successfully', user });
  } catch (err) {
    res.status(500).json({ message: 'Registration failed', error: err.message });
  }
};

const login = async (req, res) => {
  try {
    const { email, password } = req.body;
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) return res.status(401).json({ message: 'Invalid email or password' });

    if (user.isActive === false) {
      return res.status(403).json({ message: 'Your account has been suspended. Contact Admin.' });
    }

    const isMatch = await bcrypt.compare(password, user.passwordHash);
    if (!isMatch) return res.status(401).json({ message: 'Invalid email or password' });

    const token = jwt.sign(
      { id: user.id, email: user.email, role: user.role },
      JWT_SECRET,
      { expiresIn: '24h' }
    );

    res.json({
      message: 'Login successful',
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        isActive: user.isActive,
        avatarUrl: user.avatarUrl
      }
    });
  } catch (err) {
    res.status(500).json({ message: 'Login failed', error: err.message });
  }
};

const updateProfile = async (req, res) => {
  try {
    const { name, avatarUrl } = req.body;
    const user = await prisma.user.update({
      where: { id: req.user.id },
      data: { name, avatarUrl },
      select: { id: true, name: true, email: true, role: true, isActive: true, avatarUrl: true }
    });
    res.json({ message: 'Profile updated', user });
  } catch (err) {
    res.status(500).json({ message: 'Update failed', error: err.message });
  }
};

const changePassword = async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
    const user = await prisma.user.findUnique({ where: { id: req.user.id } });
    const isMatch = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!isMatch) return res.status(400).json({ message: 'Current password is incorrect' });

    const passwordHash = await bcrypt.hash(newPassword, 10);
    await prisma.user.update({ where: { id: req.user.id }, data: { passwordHash } });
    res.json({ message: 'Password changed successfully' });
  } catch (err) {
    res.status(500).json({ message: 'Password change failed', error: err.message });
  }
};

const getAllUsers = async (req, res) => {
  try {
    const users = await prisma.user.findMany({
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        isActive: true,
        avatarUrl: true,
        createdAt: true
      },
      orderBy: { createdAt: 'asc' }
    });
    res.json({ users });
  } catch (err) {
    res.status(500).json({ message: 'Failed to load staff list', error: err.message });
  }
};

const updateUserAccess = async (req, res) => {
  try {
    const { id } = req.params;
    const { role, isActive } = req.body;

    if (id === req.user.id && isActive === false) {
      return res.status(400).json({ message: 'You cannot suspend your own Admin account' });
    }

    const updated = await prisma.user.update({
      where: { id },
      data: {
        ...(role !== undefined ? { role } : {}),
        ...(isActive !== undefined ? { isActive } : {})
      },
      select: { id: true, name: true, email: true, role: true, isActive: true }
    });

    await prisma.auditLog.create({
      data: {
        userId: req.user.id,
        action: `Updated staff ${updated.email} (Role: ${updated.role}, Active: ${updated.isActive})`,
        tableName: 'User',
        recordId: updated.id
      }
    });

    res.json({ message: 'Staff permissions updated', user: updated });
  } catch (err) {
    res.status(500).json({ message: 'Failed to update staff', error: err.message });
  }
};

module.exports = {
  register,
  login,
  updateProfile,
  changePassword,
  getAllUsers,
  updateUserAccess
};