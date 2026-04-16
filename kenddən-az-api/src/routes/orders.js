// ═══════════════════════════════════════════════════════════════
//  kenddən-az-api/src/routes/orders.js
//  Sifariş yaratma, siyahı, detal, ləğv etmə
// ═══════════════════════════════════════════════════════════════

const router = require('express').Router();
const { v4: uuidv4 } = require('uuid');
const { sql, getPool, query } = require('../config/db');
const { authenticate } = require('../middleware/auth');

function genOrderNumber() {
  const d = new Date();
  const date = d.toISOString().slice(0, 10).replace(/-/g, '');
  return `KD-${date}-${Math.floor(Math.random() * 9000 + 1000)}`;
}

// ═══════════════════════════════════════════════════════════════
// GET /api/orders — alıcının sifarişləri
// ═══════════════════════════════════════════════════════════════
router.get('/', authenticate, async (req, res) => {
  try {
    const orders = await query(`
      SELECT o.OrderId, o.OrderNumber, o.TotalAmount, o.ShippingAmount, o.Note, o.CreatedAt,
             p.Method AS PaymentMethod, p.Status AS PaymentStatus
      FROM Orders o
      LEFT JOIN Payments p ON p.OrderId = o.OrderId
      WHERE o.UserId = @uid
      ORDER BY o.CreatedAt DESC
    `, { uid: req.user.UserId });

    for (const order of orders.recordset) {
      const vos = await query(`
        SELECT vo.VendorOrderId, vo.VendorId, vo.SubTotal, vo.CommissionAmount, vo.NetPayable,
               vo.Status, vo.TrackingCode, vo.UpdatedAt, v.StoreName, v.Region AS VendorRegion
        FROM VendorOrders vo
        JOIN Vendors v ON v.VendorId = vo.VendorId
        WHERE vo.OrderId = @oid
      `, { oid: order.OrderId });

      for (const vo of vos.recordset) {
        const items = await query(`
          SELECT OrderItemId, ProductId, ProductName, UnitPrice, Quantity, Unit, LineTotal
          FROM OrderItems WHERE VendorOrderId = @void
        `, { void: vo.VendorOrderId });
        vo.items = items.recordset;
      }
      order.vendorOrders = vos.recordset;
      order.VendorCount  = vos.recordset.length;
    }
    res.json(orders.recordset);
  } catch (err) { console.error(err); res.status(500).json({ error: 'Server xətası' }); }
});

// ═══════════════════════════════════════════════════════════════
// GET /api/orders/:id — alıcı üçün bir sifarişin detalı
// ═══════════════════════════════════════════════════════════════
router.get('/:id', authenticate, async (req, res) => {
  try {
    const orderR = await query(`
      SELECT o.*, p.Method AS PaymentMethod, p.Status AS PaymentStatus, p.PaidAt, p.Amount AS PaidAmount
      FROM Orders o LEFT JOIN Payments p ON p.OrderId = o.OrderId
      WHERE o.OrderId = @id AND o.UserId = @uid
    `, { id: req.params.id, uid: req.user.UserId });
    if (!orderR.recordset.length) return res.status(404).json({ error: 'Sifariş tapılmadı' });

    const order = orderR.recordset[0];

    const vos = await query(`
      SELECT vo.*, v.StoreName, v.Region AS VendorRegion
      FROM VendorOrders vo
      JOIN Vendors v ON v.VendorId = vo.VendorId
      WHERE vo.OrderId = @oid
    `, { oid: order.OrderId });

    const allItems = [];
    for (const vo of vos.recordset) {
      const items = await query(
        'SELECT * FROM OrderItems WHERE VendorOrderId = @void',
        { void: vo.VendorOrderId }
      );
      vo.items = items.recordset;
      allItems.push(...items.recordset);
    }

    res.json({
      order,
      vendorOrders: vos.recordset,
      items:        allItems,
      payment: {
        method: order.PaymentMethod,
        status: order.PaymentStatus,
        paidAt: order.PaidAt,
        amount: order.PaidAmount,
      },
    });
  } catch (err) { console.error(err); res.status(500).json({ error: 'Server xətası' }); }
});

// ═══════════════════════════════════════════════════════════════
// POST /api/orders — sifariş ver
//   • Atomiklik üçün transaction istifadə edilir
//   • Shipping vendor başına hesablanır (eyni vendor məhsulları üçün bir dəfə)
//   • Stok real-time yoxlanılır və azaldılır
//   • Hər vendorun user-inə bildiriş gedir
// ═══════════════════════════════════════════════════════════════
router.post('/', authenticate, async (req, res) => {
  const pool = await getPool();
  const tx   = new sql.Transaction(pool);

  try {
    const { items, addressId, deliverySnapshot, paymentMethod, note } = req.body;
    if (!items?.length) return res.status(400).json({ error: 'Səbət boşdur' });

    // ─── Məhsulları yoxla və stok nəzarət et ──────────────────────
    const enriched = [];
    for (const item of items) {
      const pr = await query(
        'SELECT ProductId, VendorId, Name, Price, Unit, StockQuantity, ShippingFee, Status FROM Products WHERE ProductId = @pid',
        { pid: item.productId }
      );
      if (!pr.recordset.length) {
        return res.status(400).json({ error: `Məhsul tapılmadı: ${item.productId}` });
      }
      const prod = pr.recordset[0];
      if (prod.Status !== 1) {
        return res.status(400).json({ error: `Məhsul aktiv deyil: ${prod.Name}` });
      }
      const qty = Number(item.quantity);
      if (!(qty > 0)) {
        return res.status(400).json({ error: `Keçərsiz miqdar: ${prod.Name}` });
      }
      if (Number(prod.StockQuantity) < qty) {
        return res.status(400).json({ error: `${prod.Name}: stok kifayət etmir (qalıb ${prod.StockQuantity})` });
      }
      enriched.push({ ...item, quantity: qty, product: prod });
    }

    // ─── Vendor üzrə qruplaşdır (shipping vendor başına bir dəfə hesablanır) ──
    const byVendor = {};
    for (const item of enriched) {
      const vid = item.product.VendorId;
      if (!byVendor[vid]) byVendor[vid] = [];
      byVendor[vid].push(item);
    }

    // ─── Cəm hesabla ──────────────────────────────────────────────
    let subTotalAll      = 0;
    let shippingTotalAll = 0;
    for (const vItems of Object.values(byVendor)) {
      const vSub   = vItems.reduce((s, i) => s + Number(i.product.Price) * i.quantity, 0);
      // Vendor daxilində maksimum ShippingFee (hər məhsul üçün ayrıca pulsuz/ödənişli ola bilər)
      const vShip  = vItems.reduce((mx, i) => Math.max(mx, Number(i.product.ShippingFee || 0)), 0);
      subTotalAll      += vSub;
      shippingTotalAll += vShip;
    }
    const totalAmount = subTotalAll + shippingTotalAll;

    const orderId     = uuidv4();
    const orderNumber = genOrderNumber();

    // ═══════════ TRANSACTION BAŞLAYIR ═══════════
    await tx.begin();
    const txReq = () => new sql.Request(tx);

    // Orders
    await txReq()
      .input('orderId',  sql.UniqueIdentifier, orderId)
      .input('uid',      sql.UniqueIdentifier, req.user.UserId)
      .input('num',      sql.NVarChar(50),     orderNumber)
      .input('total',    sql.Decimal(18, 2),   totalAmount)
      .input('shipping', sql.Decimal(18, 2),   shippingTotalAll)
      .input('addrId',   sql.UniqueIdentifier, addressId || null)
      .input('snap',     sql.NVarChar(sql.MAX), deliverySnapshot || null)
      .input('note',     sql.NVarChar(1000),   note || null)
      .query(`
        INSERT INTO Orders (OrderId, UserId, OrderNumber, TotalAmount, ShippingAmount,
                            DeliveryAddressId, DeliverySnapshot, Note)
        VALUES (@orderId, @uid, @num, @total, @shipping, @addrId, @snap, @note)
      `);

    // VendorOrders + OrderItems + Stok azaltma + Bildiriş
    for (const [vendorId, vItems] of Object.entries(byVendor)) {
      // CommissionRate
      const vR = await txReq()
        .input('vid', sql.UniqueIdentifier, vendorId)
        .query('SELECT CommissionRate FROM Vendors WHERE VendorId = @vid');
      const commissionRate = Number(vR.recordset[0]?.CommissionRate ?? 10);

      const vSub       = vItems.reduce((s, i) => s + Number(i.product.Price) * i.quantity, 0);
      const vShip      = vItems.reduce((mx, i) => Math.max(mx, Number(i.product.ShippingFee || 0)), 0);
      const vendorOrderId = uuidv4();

      await txReq()
        .input('void',     sql.UniqueIdentifier, vendorOrderId)
        .input('orderId',  sql.UniqueIdentifier, orderId)
        .input('vid',      sql.UniqueIdentifier, vendorId)
        .input('sub',      sql.Decimal(18, 2),   vSub)
        .input('ship',     sql.Decimal(18, 2),   vShip)
        .input('commRate', sql.Decimal(5, 2),    commissionRate)
        .query(`
          INSERT INTO VendorOrders
            (VendorOrderId, OrderId, VendorId, SubTotal, ShippingFee, CommissionRate, Status, UpdatedAt)
          VALUES (@void, @orderId, @vid, @sub, @ship, @commRate, 0, GETUTCDATE())
        `);

      for (const item of vItems) {
        const lineTotal = Number(item.product.Price) * item.quantity;
        await txReq()
          .input('iid',   sql.UniqueIdentifier, uuidv4())
          .input('void',  sql.UniqueIdentifier, vendorOrderId)
          .input('pid',   sql.UniqueIdentifier, item.productId)
          .input('pname', sql.NVarChar(255),    item.product.Name)
          .input('price', sql.Decimal(18, 2),   Number(item.product.Price))
          .input('unit',  sql.NVarChar(20),     item.product.Unit)
          .input('qty',   sql.Decimal(18, 3),   item.quantity)
          .input('line',  sql.Decimal(18, 2),   lineTotal)
          .query(`
            INSERT INTO OrderItems
              (OrderItemId, VendorOrderId, ProductId, ProductName, UnitPrice, Unit, Quantity, LineTotal)
            VALUES (@iid, @void, @pid, @pname, @price, @unit, @qty, @line)
          `);

        // Stoku azalt
        await txReq()
          .input('qty', sql.Decimal(18, 3),   item.quantity)
          .input('pid', sql.UniqueIdentifier, item.productId)
          .query('UPDATE Products SET StockQuantity = StockQuantity - @qty WHERE ProductId = @pid');
      }

      // ─── Satıcıya bildiriş ────────────────────────────────────
      // Vendors.UserId-ə birbaşa INSERT — artıq asılı deyil CROSS SELECT-dən
      const vu = await txReq()
        .input('vid', sql.UniqueIdentifier, vendorId)
        .query('SELECT UserId FROM Vendors WHERE VendorId = @vid');
      const vendorUserId = vu.recordset[0]?.UserId;

      if (vendorUserId) {
        await txReq()
          .input('nid',   sql.UniqueIdentifier, uuidv4())
          .input('uid',   sql.UniqueIdentifier, vendorUserId)
          .input('title', sql.NVarChar(255),    'Yeni sifariş!')
          .input('body',  sql.NVarChar(1000),   `${orderNumber} nömrəli sifariş daxil oldu. Məbləğ: ${vSub.toFixed(2)} ₼`)
          .input('void',  sql.UniqueIdentifier, vendorOrderId)
          .query(`
            INSERT INTO Notifications
              (NotificationId, UserId, Type, Title, Body, Channel, EntityType, EntityId, IsRead, CreatedAt)
            VALUES (@nid, @uid, 'new_order', @title, @body, 'in_app', 'VendorOrder', @void, 0, GETUTCDATE())
          `);
      }
    }

    // Ödəniş qeydi
    await txReq()
      .input('pid',    sql.UniqueIdentifier, uuidv4())
      .input('oid',    sql.UniqueIdentifier, orderId)
      .input('amount', sql.Decimal(18, 2),   totalAmount)
      .input('method', sql.NVarChar(50),     paymentMethod || 'cash_on_delivery')
      .query(`
        INSERT INTO Payments (PaymentId, OrderId, Amount, Method, Status, PaidAt)
        VALUES (@pid, @oid, @amount,
                @method,
                CASE WHEN @method = 'cash_on_delivery' THEN 'pending' ELSE 'paid' END,
                CASE WHEN @method = 'cash_on_delivery' THEN NULL ELSE GETUTCDATE() END)
      `);

    await tx.commit();
    // ═══════════ TRANSACTION SON ═══════════

    res.status(201).json({
      ok: true,
      orderId,
      orderNumber,
      totalAmount,
      vendorCount: Object.keys(byVendor).length,
    });
  } catch (err) {
    try { await tx.rollback(); } catch (_) {}
    console.error('Order place error:', err);
    res.status(500).json({ error: err.message || 'Sifariş verilmədi' });
  }
});

// ═══════════════════════════════════════════════════════════════
// PATCH /api/orders/:id/cancel — alıcı tərəfdən ləğv
//   • Yalnız bütün vendor-order-lər "Yeni" (Status=0) olduqda
//   • Stok geri qaytarılır + satıcıya bildiriş
// ═══════════════════════════════════════════════════════════════
router.patch('/:id/cancel', authenticate, async (req, res) => {
  const pool = await getPool();
  const tx   = new sql.Transaction(pool);

  try {
    const vos = await query(`
      SELECT vo.VendorOrderId, vo.VendorId, vo.Status, o.OrderNumber
      FROM VendorOrders vo
      JOIN Orders o ON o.OrderId = vo.OrderId
      WHERE vo.OrderId = @id AND o.UserId = @uid
    `, { id: req.params.id, uid: req.user.UserId });

    if (!vos.recordset.length) return res.status(404).json({ error: 'Sifariş tapılmadı' });
    if (vos.recordset.some(v => v.Status > 0)) {
      return res.status(400).json({ error: 'Artıq qəbul edilmiş sifariş ləğv edilə bilməz' });
    }

    await tx.begin();
    const txReq = () => new sql.Request(tx);

    // Status 5 = Cancelled
    await txReq()
      .input('id', sql.UniqueIdentifier, req.params.id)
      .query("UPDATE VendorOrders SET Status = 5, UpdatedAt = GETUTCDATE() WHERE OrderId = @id");

    // Stoku geri qaytar
    await txReq()
      .input('oid', sql.UniqueIdentifier, req.params.id)
      .query(`
        UPDATE p SET p.StockQuantity = p.StockQuantity + oi.Quantity
        FROM Products p
        JOIN OrderItems oi ON oi.ProductId = p.ProductId
        JOIN VendorOrders vo ON vo.VendorOrderId = oi.VendorOrderId
        WHERE vo.OrderId = @oid
      `);

    // Hər vendora bildiriş
    const orderNumber = vos.recordset[0].OrderNumber;
    for (const vo of vos.recordset) {
      const vu = await txReq()
        .input('vid', sql.UniqueIdentifier, vo.VendorId)
        .query('SELECT UserId FROM Vendors WHERE VendorId = @vid');
      const vUserId = vu.recordset[0]?.UserId;
      if (vUserId) {
        await txReq()
          .input('nid',   sql.UniqueIdentifier, uuidv4())
          .input('uid',   sql.UniqueIdentifier, vUserId)
          .input('title', sql.NVarChar(255),    'Sifariş ləğv edildi')
          .input('body',  sql.NVarChar(1000),   `${orderNumber} nömrəli sifariş alıcı tərəfindən ləğv edildi.`)
          .input('void',  sql.UniqueIdentifier, vo.VendorOrderId)
          .query(`
            INSERT INTO Notifications
              (NotificationId, UserId, Type, Title, Body, Channel, EntityType, EntityId, IsRead, CreatedAt)
            VALUES (@nid, @uid, 'order_cancelled', @title, @body, 'in_app', 'VendorOrder', @void, 0, GETUTCDATE())
          `);
      }
    }

    await tx.commit();
    res.json({ ok: true });
  } catch (err) {
    try { await tx.rollback(); } catch (_) {}
    console.error('Cancel error:', err);
    res.status(500).json({ error: 'Server xətası' });
  }
});

module.exports = router;