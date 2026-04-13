const router  = require('express').Router();
const { query, sql } = require('../db/connection');
const { authenticate } = require('../middleware/auth');

// ═══════════════════════════════════════════════════
// ADDRESSES  /api/addresses
// ═══════════════════════════════════════════════════

// GET /api/addresses
router.get('/addresses', authenticate, async (req, res, next) => {
  try {
    const result = await query(
      `SELECT * FROM UserAddresses WHERE UserId = @userId ORDER BY IsDefault DESC, AddressId`,
      { userId: { type: sql.UniqueIdentifier, value: req.user.userId } }
    );
    res.json({ ok: true, addresses: result.recordset });
  } catch (err) { next(err); }
});

// POST /api/addresses
router.post('/addresses', authenticate, async (req, res, next) => {
  try {
    const { title, region, city, addressLine, postalCode, isDefault } = req.body;
    if (!title || !region || !city || !addressLine) {
      return res.status(400).json({ ok: false, error: 'Bütün məcburi sahələri doldurun' });
    }

    if (isDefault) {
      await query(
        `UPDATE UserAddresses SET IsDefault = 0 WHERE UserId = @userId`,
        { userId: { type: sql.UniqueIdentifier, value: req.user.userId } }
      );
    }

    const result = await query(
      `INSERT INTO UserAddresses (AddressId,UserId,Title,Region,City,AddressLine,PostalCode,IsDefault)
       OUTPUT INSERTED.AddressId
       VALUES (NEWID(),@userId,@title,@region,@city,@addressLine,@postalCode,@isDefault)`,
      {
        userId:      { type: sql.UniqueIdentifier, value: req.user.userId },
        title:       { type: sql.NVarChar(80),     value: title },
        region:      { type: sql.NVarChar(100),    value: region },
        city:        { type: sql.NVarChar(100),    value: city },
        addressLine: { type: sql.NVarChar(500),    value: addressLine },
        postalCode:  { type: sql.NVarChar(20),     value: postalCode || null },
        isDefault:   { type: sql.Bit,              value: isDefault ? 1 : 0 },
      }
    );
    res.status(201).json({ ok: true, addressId: result.recordset[0].AddressId });
  } catch (err) { next(err); }
});

// PATCH /api/addresses/:id
router.patch('/addresses/:id', authenticate, async (req, res, next) => {
  try {
    const { title, region, city, addressLine, postalCode, isDefault } = req.body;

    if (isDefault) {
      await query(
        `UPDATE UserAddresses SET IsDefault = 0 WHERE UserId = @userId`,
        { userId: { type: sql.UniqueIdentifier, value: req.user.userId } }
      );
    }

    await query(
      `UPDATE UserAddresses SET
         Title       = ISNULL(@title, Title),
         Region      = ISNULL(@region, Region),
         City        = ISNULL(@city, City),
         AddressLine = ISNULL(@addressLine, AddressLine),
         PostalCode  = ISNULL(@postalCode, PostalCode),
         IsDefault   = ISNULL(@isDefault, IsDefault)
       WHERE AddressId = @id AND UserId = @userId`,
      {
        id:          { type: sql.UniqueIdentifier, value: req.params.id },
        userId:      { type: sql.UniqueIdentifier, value: req.user.userId },
        title:       { type: sql.NVarChar(80),     value: title || null },
        region:      { type: sql.NVarChar(100),    value: region || null },
        city:        { type: sql.NVarChar(100),    value: city || null },
        addressLine: { type: sql.NVarChar(500),    value: addressLine || null },
        postalCode:  { type: sql.NVarChar(20),     value: postalCode ?? null },
        isDefault:   { type: sql.Bit,              value: isDefault !== undefined ? (isDefault ? 1 : 0) : null },
      }
    );
    res.json({ ok: true, message: 'Ünvan yeniləndi' });
  } catch (err) { next(err); }
});

// DELETE /api/addresses/:id
router.delete('/addresses/:id', authenticate, async (req, res, next) => {
  try {
    await query(
      `DELETE FROM UserAddresses WHERE AddressId = @id AND UserId = @userId`,
      {
        id:     { type: sql.UniqueIdentifier, value: req.params.id },
        userId: { type: sql.UniqueIdentifier, value: req.user.userId },
      }
    );
    res.json({ ok: true, message: 'Ünvan silindi' });
  } catch (err) { next(err); }
});

// ═══════════════════════════════════════════════════
// NOTIFICATIONS  /api/notifications
// ═══════════════════════════════════════════════════

// GET /api/notifications
router.get('/notifications', authenticate, async (req, res, next) => {
  try {
    const result = await query(
      `SELECT TOP 50 NotificationId, Type, Title, Body, Channel, IsRead, EntityType, EntityId, CreatedAt
       FROM Notifications
       WHERE UserId = @userId OR UserId IS NULL
       ORDER BY CreatedAt DESC`,
      { userId: { type: sql.UniqueIdentifier, value: req.user.userId } }
    );
    res.json({ ok: true, notifications: result.recordset });
  } catch (err) { next(err); }
});

// PATCH /api/notifications/:id/read
router.patch('/notifications/:id/read', authenticate, async (req, res, next) => {
  try {
    await query(
      `UPDATE Notifications SET IsRead = 1
       WHERE NotificationId = @id AND (UserId = @userId OR UserId IS NULL)`,
      {
        id:     { type: sql.UniqueIdentifier, value: req.params.id },
        userId: { type: sql.UniqueIdentifier, value: req.user.userId },
      }
    );
    res.json({ ok: true });
  } catch (err) { next(err); }
});

// PATCH /api/notifications/read-all
router.patch('/notifications/read-all', authenticate, async (req, res, next) => {
  try {
    await query(
      `UPDATE Notifications SET IsRead = 1
       WHERE (UserId = @userId OR UserId IS NULL) AND IsRead = 0`,
      { userId: { type: sql.UniqueIdentifier, value: req.user.userId } }
    );
    res.json({ ok: true });
  } catch (err) { next(err); }
});

module.exports = router;
