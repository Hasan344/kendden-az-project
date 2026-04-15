const router  = require('express').Router();
const bcrypt  = require('bcryptjs');
const jwt     = require('jsonwebtoken');
const { v4: uuidv4 } = require('uuid');
const { query } = require('../config/db');
const { authenticate } = require('../middleware/auth');

function signToken(userId) {
  return jwt.sign({ userId }, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES_IN || '7d' });
}

// POST /api/auth/register
router.post('/register', async (req, res) => {
  try {
    const { fullName, email, phoneNumber, password } = req.body;
    if (!fullName || !password || (!email && !phoneNumber))
      return res.status(400).json({ error: 'Ad, şifrə və e-mail/telefon tələb olunur' });

    if (email) {
      const dup = await query('SELECT UserId FROM Users WHERE Email = @email', { email });
      if (dup.recordset.length) return res.status(409).json({ error: 'Bu e-mail artıq qeydiyyatlıdır' });
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const userId = uuidv4();
    await query(`
      INSERT INTO Users (UserId, FullName, Email, PhoneNumber, PasswordHash, AuthProvider, Role, IsActive)
      VALUES (@userId, @fullName, @email, @phone, @hash, 'local', 1, 1)
    `, { userId, fullName, email: email || null, phone: phoneNumber || null, hash: passwordHash });

    const token = signToken(userId);
    res.status(201).json({ token, user: { userId, fullName, email, role: 1 } });
  } catch (err) { console.error(err); res.status(500).json({ error: 'Server xətası' }); }
});

// POST /api/auth/login
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) return res.status(400).json({ error: 'E-mail və şifrə tələb olunur' });

    const result = await query('SELECT * FROM Users WHERE Email = @email AND IsActive = 1', { email });
    const user = result.recordset[0];
    if (!user) return res.status(401).json({ error: 'İstifadəçi tapılmadı' });

    const valid = await bcrypt.compare(password, user.PasswordHash);
    if (!valid) return res.status(401).json({ error: 'Şifrə yanlışdır' });

    const token = signToken(user.UserId);
    res.json({
      token,
      user: {
        userId:      user.UserId,
        fullName:    user.FullName,
        email:       user.Email,
        phoneNumber: user.PhoneNumber,
        role:        user.Role,
      },
    });
  } catch (err) { console.error(err); res.status(500).json({ error: 'Server xətası' }); }
});

// GET /api/auth/me
// ─── DÜZƏLIŞ: req.user PascalCase-dir (middleware-dən gəlir).
//              Frontend camelCase gözləyir. Normalize edib qaytarırıq.
router.get('/me', authenticate, async (req, res) => {
  try {
    const vendor = await query(
      'SELECT VendorId, StoreName, Status FROM Vendors WHERE UserId = @uid',
      { uid: req.user.UserId }
    );
    res.json({
      user: {
        userId:      req.user.UserId,
        fullName:    req.user.FullName,
        email:       req.user.Email,
        phoneNumber: req.user.PhoneNumber,
        role:        req.user.Role,         // ← frontend role yoxlayır
        isActive:    req.user.IsActive,
        vendor:      vendor.recordset[0] || null,
      },
    });
  } catch (err) { res.status(500).json({ error: 'Server xətası' }); }
});

// PUT /api/auth/profile
router.put('/profile', authenticate, async (req, res) => {
  try {
    const { fullName, phoneNumber } = req.body;
    await query(
      'UPDATE Users SET FullName=@fullName, PhoneNumber=@phone, UpdatedAt=GETUTCDATE() WHERE UserId=@uid',
      { fullName, phone: phoneNumber || null, uid: req.user.UserId }
    );
    res.json({ ok: true });
  } catch (err) { res.status(500).json({ error: 'Server xətası' }); }
});

// PUT /api/auth/password
router.put('/password', authenticate, async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
    const r = await query('SELECT PasswordHash FROM Users WHERE UserId=@uid', { uid: req.user.UserId });
    const valid = await bcrypt.compare(currentPassword, r.recordset[0].PasswordHash);
    if (!valid) return res.status(401).json({ error: 'Cari şifrə yanlışdır' });
    const hash = await bcrypt.hash(newPassword, 12);
    await query('UPDATE Users SET PasswordHash=@hash WHERE UserId=@uid', { hash, uid: req.user.UserId });
    res.json({ ok: true });
  } catch (err) { res.status(500).json({ error: 'Server xətası' }); }
});

module.exports = router;