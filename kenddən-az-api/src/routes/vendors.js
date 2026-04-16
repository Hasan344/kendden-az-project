// ═══════════════════════════════════════════════════════════════
//  kenddən-az-api/src/routes/vendors.js
//  Satıcı endpoint-ləri (public list, dashboard, sifariş idarəsi)
// ═══════════════════════════════════════════════════════════════

const router = require('express').Router();
const { v4: uuidv4 } = require('uuid');
const { query } = require('../config/db');
const { authenticate, requireRole, requireOwnVendor } = require('../middleware/auth');

// Keçərli status keçidlərini tutan xəritə (Status 0→1→2→3→4, 5=cancelled)
const NEXT_STATUS = { 0: [1, 5], 1: [2, 5], 2: [3, 5], 3: [4], 4: [], 5: [] };
const STATUS_LABELS = ['Yeni', 'Qəbul edildi', 'Hazırlanır', 'Kuryerdə', 'Tamamlandı', 'Ləğv edildi'];

// ═══════════════════════════════════════════════════════════════
// GET /api/vendors — ictimai siyahı
// ═══════════════════════════════════════════════════════════════
router.get('/', async (req, res) => {
  try {
    const { region, search, page = 1, limit = 20 } = req.query;
    const offset = (parseInt(page) - 1) * parseInt(limit);
    let where = ['v.Status = 1']; const params = {};
    if (region) { where.push('v.Region = @region'); params.region = region; }
    if (search) { where.push('v.StoreName LIKE @search'); params.search = `%${search}%`; }
    const whereStr = where.join(' AND ');
    const result = await query(`
      SELECT v.VendorId, v.StoreName, v.StoreSlug, v.Description, v.Region, v.TotalSales, v.LogoUrl,
             (SELECT COUNT(*) FROM Products WHERE VendorId = v.VendorId AND Status = 1) AS ProductCount
      FROM Vendors v WHERE ${whereStr} ORDER BY v.TotalSales DESC
      OFFSET @offset ROWS FETCH NEXT @limit ROWS ONLY
    `, { ...params, offset, limit: parseInt(limit) });
    res.json(result.recordset);
  } catch (err) { res.status(500).json({ error: 'Server xətası' }); }
});

// ═══════════════════════════════════════════════════════════════
// GET /api/vendors/me  (sadə vendor məlumatı)
// ═══════════════════════════════════════════════════════════════
router.get('/me', authenticate, requireRole(2, 3), requireOwnVendor, async (req, res) => {
  try {
    const vendorId = req.vendor.VendorId;
    const result = await query(`
      SELECT v.VendorId, v.StoreName, v.StoreSlug, v.Description, v.Region, v.Status,
             v.VOEN, v.BankIBAN, v.LogoUrl, v.CommissionRate, v.TotalSales, v.CreatedAt
      FROM Vendors v WHERE v.VendorId = @vid
    `, { vid: vendorId });
    if (!result.recordset.length) return res.status(404).json({ error: 'Satıcı tapılmadı' });
    res.json({ vendor: result.recordset[0] });
  } catch (err) { res.status(500).json({ error: 'Server xətası' }); }
});

// ═══════════════════════════════════════════════════════════════
// GET /api/vendors/me/dashboard
//   ZƏNGİNLƏŞDİRİLDİ:
//   - Orders JOIN → OrderNumber, OrderCreatedAt, Note, DeliverySnapshot
//   - Users   JOIN → alıcının adı və telefonu (vendor kimin sifariş verdiyini görsün)
// ═══════════════════════════════════════════════════════════════
router.get('/me/dashboard', authenticate, requireRole(2, 3), requireOwnVendor, async (req, res) => {
  try {
    const vendorId = req.vendor.VendorId;

    const vendorResult = await query(`
      SELECT v.VendorId, v.StoreName, v.StoreSlug, v.Description, v.Region, v.Status,
             v.VOEN, v.BankIBAN, v.LogoUrl, v.CommissionRate, v.TotalSales, v.CreatedAt
      FROM Vendors v WHERE v.VendorId = @vid
    `, { vid: vendorId });

    const vOrders = await query(`
      SELECT vo.VendorOrderId, vo.OrderId, vo.SubTotal, vo.ShippingFee, vo.CommissionAmount, vo.NetPayable,
             vo.Status, vo.TrackingCode, vo.UpdatedAt,
             o.OrderNumber, o.CreatedAt AS OrderCreatedAt, o.Note, o.DeliverySnapshot,
             u.FullName AS CustomerName, u.PhoneNumber AS CustomerPhone
      FROM VendorOrders vo
      JOIN Orders o ON o.OrderId = vo.OrderId
      JOIN Users  u ON u.UserId  = o.UserId
      WHERE vo.VendorId = @vid
      ORDER BY vo.UpdatedAt DESC
    `, { vid: vendorId });

    for (const vo of vOrders.recordset) {
      const items = await query(
        'SELECT * FROM OrderItems WHERE VendorOrderId = @void',
        { void: vo.VendorOrderId }
      );
      vo.items = items.recordset;
    }

    const payouts = await query(
      'SELECT * FROM VendorPayouts WHERE VendorId = @vid ORDER BY RequestedAt DESC',
      { vid: vendorId }
    );

    res.json({
      vendor:       vendorResult.recordset[0] || null,
      vendorOrders: vOrders.recordset,
      payouts:      payouts.recordset,
    });
  } catch (err) { console.error(err); res.status(500).json({ error: 'Server xətası' }); }
});

// ═══════════════════════════════════════════════════════════════
// GET /api/vendors/me/orders/:voId — bir vendor-sifarişin tam detalı
//   (Bildirişdən keçidlə açılacaq səhifə üçün)
// ═══════════════════════════════════════════════════════════════
router.get('/me/orders/:voId', authenticate, requireRole(2, 3), requireOwnVendor, async (req, res) => {
  try {
    const result = await query(`
      SELECT vo.*, o.OrderNumber, o.CreatedAt AS OrderCreatedAt, o.Note, o.DeliverySnapshot,
             u.FullName AS CustomerName, u.PhoneNumber AS CustomerPhone, u.Email AS CustomerEmail
      FROM VendorOrders vo
      JOIN Orders o ON o.OrderId = vo.OrderId
      JOIN Users  u ON u.UserId  = o.UserId
      WHERE vo.VendorOrderId = @voId AND vo.VendorId = @vid
    `, { voId: req.params.voId, vid: req.vendor.VendorId });

    if (!result.recordset.length) return res.status(404).json({ error: 'Sifariş tapılmadı' });
    const vo = result.recordset[0];

    const items = await query(
      'SELECT * FROM OrderItems WHERE VendorOrderId = @void',
      { void: vo.VendorOrderId }
    );
    vo.items = items.recordset;

    res.json({ vendorOrder: vo });
  } catch (err) { console.error(err); res.status(500).json({ error: 'Server xətası' }); }
});

// ═══════════════════════════════════════════════════════════════
// GET /api/vendors/:id — ictimai mağaza səhifəsi
// ═══════════════════════════════════════════════════════════════
router.get('/:id', async (req, res) => {
  try {
    const r = await query(`
      SELECT v.*,
        (SELECT COUNT(*) FROM Products WHERE VendorId = v.VendorId AND Status = 1) AS ProductCount,
        (SELECT AVG(CAST(pr.Rating AS DECIMAL(3,2))) FROM ProductReviews pr
          JOIN Products p ON p.ProductId = pr.ProductId
          WHERE p.VendorId = v.VendorId AND pr.IsApproved = 1) AS AvgRating
      FROM Vendors v WHERE v.VendorId = @id AND v.Status = 1
    `, { id: req.params.id });
    if (!r.recordset.length) return res.status(404).json({ error: 'Mağaza tapılmadı' });

    const products = await query(`
      SELECT p.ProductId, p.Name, p.Price, p.Unit, p.AverageRating, p.TotalReviews, p.StockQuantity,
             p.CategoryId, c.Name AS CategoryName,
             (SELECT TOP 1 ImageUrl FROM ProductImages WHERE ProductId = p.ProductId AND IsPrimary = 1) AS PrimaryImage
      FROM Products p JOIN Categories c ON c.CategoryId = p.CategoryId
      WHERE p.VendorId = @id AND p.Status = 1 ORDER BY p.CreatedAt DESC
    `, { id: req.params.id });
    res.json({ ...r.recordset[0], products: products.recordset });
  } catch (err) { res.status(500).json({ error: 'Server xətası' }); }
});

// ═══════════════════════════════════════════════════════════════
// POST /api/vendors/register
// ═══════════════════════════════════════════════════════════════
router.post('/register', authenticate, async (req, res) => {
  try {
    const existing = await query('SELECT VendorId FROM Vendors WHERE UserId = @uid', { uid: req.user.UserId });
    if (existing.recordset.length) return res.status(409).json({ error: 'Artıq mağazanız var' });
    const { storeName, description, voen, region, bankIBAN } = req.body;
    if (!storeName || !region) return res.status(400).json({ error: 'Mağaza adı və bölgə tələb olunur' });
    const vendorId = uuidv4();
    const slug = storeName.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '') + '-' + vendorId.slice(0, 6);
    await query(`
      INSERT INTO Vendors (VendorId, UserId, StoreName, StoreSlug, Description, VOEN, Region, BankIBAN, Status, CommissionRate)
      VALUES (@vid, @uid, @name, @slug, @desc, @voen, @region, @iban, 0, 10)
    `, {
      vid: vendorId, uid: req.user.UserId, name: storeName, slug, desc: description || null,
      voen: voen || null, region, iban: bankIBAN || null,
    });
    await query('UPDATE Users SET Role = 2 WHERE UserId = @uid AND Role = 1', { uid: req.user.UserId });
    res.status(201).json({ ok: true, vendorId });
  } catch (err) { res.status(500).json({ error: 'Server xətası' }); }
});

// ═══════════════════════════════════════════════════════════════
// PATCH /api/vendors/orders/:voId/status
//   DÜZƏLIŞLƏR:
//   - Status keçidləri validasiya edilir (0→1→2→3→4, lazım olsa 0-3 arası 5-ə = ləğv)
//   - Qeyri-qanuni keçid 400 qaytarır
//   - Status=4 (Tamamlandı) olduqda komissiya/net hesablanır və TotalSales artır
//   - ALICIYA BİLDİRİŞ göndərilir (əvvəl yox idi)
// ═══════════════════════════════════════════════════════════════
router.patch('/orders/:voId/status', authenticate, requireRole(2, 3), requireOwnVendor, async (req, res) => {
  try {
    const { status, trackingCode } = req.body;
    const newStatus = parseInt(status);

    if (isNaN(newStatus) || newStatus < 0 || newStatus > 5) {
      return res.status(400).json({ error: 'Keçərsiz status' });
    }

    // Mövcud vəziyyəti al
    const cur = await query(`
      SELECT vo.Status, vo.SubTotal, vo.CommissionRate, vo.VendorId,
             o.OrderId, o.OrderNumber, o.UserId AS BuyerUserId
      FROM VendorOrders vo
      JOIN Orders o ON o.OrderId = vo.OrderId
      WHERE vo.VendorOrderId = @voId AND vo.VendorId = @vid
    `, { voId: req.params.voId, vid: req.vendor.VendorId });

    if (!cur.recordset.length) return res.status(404).json({ error: 'Sifariş tapılmadı' });
    const currentStatus = cur.recordset[0].Status;

    // Keçid validasiyası
    const allowed = NEXT_STATUS[currentStatus] || [];
    if (!allowed.includes(newStatus)) {
      return res.status(400).json({
        error: `Status "${STATUS_LABELS[currentStatus]}"-dən "${STATUS_LABELS[newStatus]}"-ə keçmək mümkün deyil`,
      });
    }

    // Statusu yenilə
    await query(`
      UPDATE VendorOrders
      SET Status = @s, TrackingCode = @tc, UpdatedAt = GETUTCDATE()
      WHERE VendorOrderId = @voId AND VendorId = @vid
    `, { s: newStatus, tc: trackingCode || null, voId: req.params.voId, vid: req.vendor.VendorId });

    // Tamamlandıqda komissiya hesabla
    if (newStatus === 4) {
      const { SubTotal, CommissionRate } = cur.recordset[0];
      const commission = Number(SubTotal) * (Number(CommissionRate) / 100);
      const net        = Number(SubTotal) - commission;
      await query(`
        UPDATE VendorOrders SET CommissionAmount = @comm, NetPayable = @net
        WHERE VendorOrderId = @voId
      `, { comm: commission, net, voId: req.params.voId });
      await query(`
        UPDATE Vendors SET TotalSales = TotalSales + @sub WHERE VendorId = @vid
      `, { sub: SubTotal, vid: req.vendor.VendorId });
    }

    // ─── ALICIYA bildiriş ─────────────────────────────────────────
    const { BuyerUserId, OrderNumber, OrderId } = cur.recordset[0];
    const titleMap = {
      1: 'Sifarişiniz qəbul edildi',
      2: 'Sifarişiniz hazırlanır',
      3: 'Sifarişiniz kuryerdədir',
      4: 'Sifarişiniz çatdırıldı',
      5: 'Sifariş ləğv edildi',
    };
    if (titleMap[newStatus]) {
      await query(`
        INSERT INTO Notifications
          (NotificationId, UserId, Type, Title, Body, Channel, EntityType, EntityId, IsRead, CreatedAt)
        VALUES (@nid, @uid, @type, @title, @body, 'in_app', 'Order', @oid, 0, GETUTCDATE())
      `, {
        nid:   uuidv4(),
        uid:   BuyerUserId,
        type:  `order_status_${newStatus}`,
        title: titleMap[newStatus],
        body:  `${OrderNumber} nömrəli sifarişinizin statusu yeniləndi: ${STATUS_LABELS[newStatus]}${trackingCode ? ` (İzləmə: ${trackingCode})` : ''}`,
        oid:   OrderId,
      });
    }

    res.json({ ok: true, status: newStatus, statusLabel: STATUS_LABELS[newStatus] });
  } catch (err) { console.error(err); res.status(500).json({ error: 'Server xətası' }); }
});

// ═══════════════════════════════════════════════════════════════
// POST /api/vendors/payouts
// ═══════════════════════════════════════════════════════════════
router.post('/payouts', authenticate, requireRole(2, 3), requireOwnVendor, async (req, res) => {
  try {
    const { amount } = req.body;
    if (!amount || amount <= 0) return res.status(400).json({ error: 'Məbləğ tələb olunur' });
    const payoutId = uuidv4();
    await query(`
      INSERT INTO VendorPayouts (PayoutId, VendorId, Amount, Status, RequestedAt)
      VALUES (@pid, @vid, @amount, 'pending', GETUTCDATE())
    `, { pid: payoutId, vid: req.vendor.VendorId, amount: parseFloat(amount) });
    res.status(201).json({ ok: true, payoutId });
  } catch (err) { res.status(500).json({ error: 'Server xətası' }); }
});

module.exports = router;