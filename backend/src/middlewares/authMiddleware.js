const jwt = require('jsonwebtoken');

const JWT_SECRET = process.env.JWT_SECRET || 'blacwera_super_secret_jwt_key_2026';

// 1. User Log වී ඇත්දැයි පරීක්ෂා කිරීම (Authentication)
const authenticateToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1]; // Bearer <TOKEN>

  if (!token) {
    return res.status(401).json({ message: 'Access denied. No token provided.' });
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.user = decoded; // { id, email, role }
    next();
  } catch (error) {
    return res.status(403).json({ message: 'Invalid or expired token.' });
  }
};

// 2. අදාළ Role එකට අවසර තිබේදැයි පරීක්ෂා කිරීම (RBAC Authorization)
const authorizeRoles = (...allowedRoles) => {
  return (req, res, next) => {
    if (!req.user || !allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        message: `Access denied. Required role: ${allowedRoles.join(' or ')}`
      });
    }
    next();
  };
};

module.exports = { authenticateToken, authorizeRoles };