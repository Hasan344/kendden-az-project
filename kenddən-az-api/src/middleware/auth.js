const jwt    = require('jsonwebtoken');
const { query } = require('../config/db');

async function authenticate(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Token tapılmadı' });
  }
  const token = authHeader.split(' ')[1];
  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    const result = await query(
      'SELECT UserId, FullName, Email, PhoneNumber, Role, IsActive FROM Users WHERE UserId = @uid',
      { uid: payload.userId }
    );
    const user = result.recordset[0];
    if (!user || !user.IsActive) {
      return res.status(401).json({ error: 'İstifadəçi aktiv deyil' });
    }
    req.user = user;
    next();
  } catch {
    return res.status(401).json({ error: 'Token etibarsızdır' });
  }
}

function requireRole(...roles) {
  return (req, res, next) => {
    if (!roles.includes(req.user?.Role)) {
      return res.status(403).json({ error: 'İcazə yoxdur' });
    }
    next();
  };
}

async function requireOwnVendor(req, res, next) {
  if (req.user.Role === 3) return next();
  const result = await query(
    'SELECT VendorId FROM Vendors WHERE UserId = @uid',
    { uid: req.user.UserId }
  );
  const vendor = result.recordset[0];
  if (!vendor) return res.status(403).json({ error: 'Satıcı profili tapılmadı' });
  req.vendor = vendor;
  next();
}

module.exports = { authenticate, requireRole, requireOwnVendor };
