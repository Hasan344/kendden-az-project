const router = require('express').Router();
const { query } = require('../config/db');
const { authenticate, requireRole } = require('../middleware/auth');

const adminOnly = [authenticate, requireRole(3)];

// GET /api/admin/stats
router.get('/stats', ...adminOnly, async (req, res) => {
  try {
    const stats = await query(`
      SELECT
        (SELECT COUNT(*) FROM Users)                                          AS TotalUsers,
        (SELECT COUNT(*) FROM Vendors WHERE Status=1)                        AS ActiveVendors,
        (SELECT COUNT(*) FROM Vendors WHERE Status=0)                        AS PendingVendors,
        (SELECT COUNT(*) FROM Orders)                                        AS TotalOrders,
        (SELECT COUNT(*) FROM Products WHERE Status=1)                       AS ActiveProducts,
        (SELECT ISNULL(SUM(CommissionAmount),0) FROM VendorOrders WHERE Status=4) AS TotalCommission,
        (SELECT ISNULL(SUM(SubTotal),0) FROM VendorOrders WHERE Status=4)   AS TotalGMV,
        (SELECT COUNT(*) FROM VendorPayouts WHERE Status='pending')          AS PendingPayouts
    `);
    res.json(stats.recordset[0]);
  } catch(err) { res.status(500).json({ error:'Server xətası' }); }
});

// GET /api/admin/users
router.get('/users', ...adminOnly, async (req, res) => {
  try {
    const { search, role, page=1, limit=30 } = req.query;
    const offset = (parseInt(page)-1)*parseInt(limit);
    let where=['1=1']; const params={};
    if (search) { where.push('(u.FullName LIKE @s OR u.Email LIKE @s)'); params.s=`%${search}%`; }
    if (role)   { where.push('u.Role=@role'); params.role=parseInt(role); }
    const result = await query(`
      SELECT u.UserId,u.FullName,u.Email,u.PhoneNumber,u.Role,u.IsActive,u.CreatedAt,
             v.StoreName, v.Status AS VendorStatus
      FROM Users u LEFT JOIN Vendors v ON v.UserId=u.UserId
      WHERE ${where.join(' AND ')} ORDER BY u.CreatedAt DESC
      OFFSET @offset ROWS FETCH NEXT @limit ROWS ONLY
    `, { ...params, offset, limit:parseInt(limit) });
    res.json(result.recordset);
  } catch(err) { res.status(500).json({ error:'Server xətası' }); }
});

// PATCH /api/admin/users/:id — rol/status dəyiş
router.patch('/users/:id', ...adminOnly, async (req, res) => {
  try {
    const { role, isActive } = req.body;
    if (role!==undefined)     await query('UPDATE Users SET Role=@role WHERE UserId=@id',     { role:parseInt(role), id:req.params.id });
    if (isActive!==undefined) await query('UPDATE Users SET IsActive=@v WHERE UserId=@id',    { v:isActive?1:0, id:req.params.id });
    res.json({ ok:true });
  } catch(err) { res.status(500).json({ error:'Server xətası' }); }
});

// PATCH /api/admin/vendors/:id — təsdiqlə/blokla
router.patch('/vendors/:id', ...adminOnly, async (req, res) => {
  try {
    const { status } = req.body; // 0=gözləyir 1=aktiv 2=blok
    await query(`
      UPDATE Vendors SET Status=@s, ApprovedAt=CASE WHEN @s=1 THEN GETUTCDATE() ELSE ApprovedAt END,
        ApprovedByUserId=CASE WHEN @s=1 THEN @adminId ELSE ApprovedByUserId END
      WHERE VendorId=@id
    `, { s:parseInt(status), adminId:req.user.UserId, id:req.params.id });
    res.json({ ok:true });
  } catch(err) { res.status(500).json({ error:'Server xətası' }); }
});

// PATCH /api/admin/products/:id — təsdiqlə/blokla
router.patch('/products/:id', ...adminOnly, async (req, res) => {
  try {
    const { status } = req.body;
    await query('UPDATE Products SET Status=@s WHERE ProductId=@id', { s:parseInt(status), id:req.params.id });
    res.json({ ok:true });
  } catch(err) { res.status(500).json({ error:'Server xətası' }); }
});

// GET /api/admin/vendors — satıcı siyahısı
router.get('/vendors', ...adminOnly, async (req, res) => {
  try {
    const result = await query(`
      SELECT v.*,u.FullName AS OwnerName,u.Email AS OwnerEmail,
             (SELECT COUNT(*) FROM Products WHERE VendorId=v.VendorId) AS ProductCount,
             (SELECT COUNT(*) FROM VendorOrders WHERE VendorId=v.VendorId) AS OrderCount
      FROM Vendors v JOIN Users u ON u.UserId=v.UserId
      ORDER BY v.CreatedAt DESC
    `);
    res.json(result.recordset);
  } catch(err) { res.status(500).json({ error:'Server xətası' }); }
});

// GET /api/admin/payouts — ödəniş tələbləri
router.get('/payouts', ...adminOnly, async (req, res) => {
  try {
    const result = await query(`
      SELECT vp.*,v.StoreName,v.BankIBAN FROM VendorPayouts vp JOIN Vendors v ON v.VendorId=vp.VendorId
      ORDER BY vp.RequestedAt DESC
    `);
    res.json(result.recordset);
  } catch(err) { res.status(500).json({ error:'Server xətası' }); }
});

// PATCH /api/admin/payouts/:id — ödə
router.patch('/payouts/:id', ...adminOnly, async (req, res) => {
  try {
    await query(`
      UPDATE VendorPayouts SET Status='paid',ProcessedAt=GETUTCDATE(),ProcessedBy=@adminId
      WHERE PayoutId=@id
    `, { adminId:req.user.UserId, id:req.params.id });
    res.json({ ok:true });
  } catch(err) { res.status(500).json({ error:'Server xətası' }); }
});

// GET /api/admin/categories
router.get('/categories', ...adminOnly, async (req, res) => {
  try {
    const result = await query('SELECT * FROM Categories ORDER BY SortOrder');
    res.json(result.recordset);
  } catch(err) { res.status(500).json({ error: 'Server xətası' }); }
});

// POST /api/admin/categories
router.post('/categories', ...adminOnly, async (req, res) => {
  try {
    const { name, icon, sortOrder = 0 } = req.body;
    if (!name) return res.status(400).json({ error: 'Ad tələb olunur' });
    const result = await query(
      `INSERT INTO Categories (Name, Icon, SortOrder, IsActive)
       OUTPUT INSERTED.CategoryId
       VALUES (@name, @icon, @sortOrder, 1)`,
      { name, icon: icon || '🌿', sortOrder: parseInt(sortOrder) }
    );
    res.status(201).json({ ok: true, categoryId: result.recordset[0].CategoryId });
  } catch(err) { res.status(500).json({ error: 'Server xətası' }); }
});

// PATCH /api/admin/categories/:id
router.patch('/categories/:id', ...adminOnly, async (req, res) => {
  try {
    const { name, icon, sortOrder, isActive } = req.body;
    await query(
      `UPDATE Categories SET
        Name      = COALESCE(@name, Name),
        Icon      = COALESCE(@icon, Icon),
        SortOrder = COALESCE(@sortOrder, SortOrder),
        IsActive  = COALESCE(@isActive, IsActive)
       WHERE CategoryId = @id`,
      { name: name || null, icon: icon || null,
        sortOrder: sortOrder != null ? parseInt(sortOrder) : null,
        isActive: isActive != null ? (isActive ? 1 : 0) : null,
        id: parseInt(req.params.id) }
    );
    res.json({ ok: true });
  } catch(err) { res.status(500).json({ error: 'Server xətası' }); }
});


module.exports = router;
