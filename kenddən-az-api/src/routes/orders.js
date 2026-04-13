const router = require('express').Router();
const { v4: uuidv4 } = require('uuid');
const { query } = require('../config/db');
const { authenticate } = require('../middleware/auth');

function genOrderNumber() {
  const d = new Date();
  const date = d.toISOString().slice(0,10).replace(/-/g,'');
  return `KD-${date}-${Math.floor(Math.random()*9000+1000)}`;
}

// GET /api/orders — alıcının sifarişləri
router.get('/', authenticate, async (req, res) => {
  try {
    const orders = await query(`
      SELECT o.OrderId,o.OrderNumber,o.TotalAmount,o.ShippingAmount,o.Note,o.CreatedAt,
             p.Method AS PaymentMethod, p.Status AS PaymentStatus
      FROM Orders o
      LEFT JOIN Payments p ON p.OrderId=o.OrderId
      WHERE o.UserId=@uid ORDER BY o.CreatedAt DESC
    `, { uid: req.user.UserId });

    for (const order of orders.recordset) {
      const vos = await query(`
        SELECT vo.VendorOrderId,vo.VendorId,vo.SubTotal,vo.CommissionAmount,vo.NetPayable,
               vo.Status,vo.TrackingCode,vo.UpdatedAt,v.StoreName
        FROM VendorOrders vo JOIN Vendors v ON v.VendorId=vo.VendorId
        WHERE vo.OrderId=@oid
      `, { oid: order.OrderId });

      for (const vo of vos.recordset) {
        const items = await query(`
          SELECT OrderItemId,ProductId,ProductName,UnitPrice,Quantity,Unit,LineTotal
          FROM OrderItems WHERE VendorOrderId=@void
        `, { void: vo.VendorOrderId });
        vo.items = items.recordset;
      }
      order.vendorOrders = vos.recordset;
    }
    res.json(orders.recordset);
  } catch(err) { console.error(err); res.status(500).json({ error: 'Server xətası' }); }
});

// GET /api/orders/:id
router.get('/:id', authenticate, async (req, res) => {
  try {
    const orderR = await query(`
      SELECT o.*,p.Method AS PaymentMethod,p.Status AS PaymentStatus,p.PaidAt
      FROM Orders o LEFT JOIN Payments p ON p.OrderId=o.OrderId
      WHERE o.OrderId=@id AND o.UserId=@uid
    `, { id: req.params.id, uid: req.user.UserId });
    if (!orderR.recordset.length) return res.status(404).json({ error: 'Sifariş tapılmadı' });
    const order = orderR.recordset[0];
    const vos   = await query(`
      SELECT vo.*,v.StoreName,v.Region FROM VendorOrders vo JOIN Vendors v ON v.VendorId=vo.VendorId WHERE vo.OrderId=@oid
    `, { oid: order.OrderId });
    for (const vo of vos.recordset) {
      const items = await query('SELECT * FROM OrderItems WHERE VendorOrderId=@void', { void: vo.VendorOrderId });
      vo.items = items.recordset;
    }
    order.vendorOrders = vos.recordset;
    res.json(order);
  } catch(err) { console.error(err); res.status(500).json({ error: 'Server xətası' }); }
});

// POST /api/orders — sifariş ver
router.post('/', authenticate, async (req, res) => {
  try {
    const { items, addressId, deliverySnapshot, paymentMethod, note } = req.body;
    if (!items?.length) return res.status(400).json({ error: 'Səbət boşdur' });

    // Məhsulları yoxla
    const enriched = [];
    for (const item of items) {
      const p = await query('SELECT * FROM Products WHERE ProductId=@pid AND Status=1', { pid: item.productId });
      if (!p.recordset.length) return res.status(400).json({ error: `Məhsul tapılmadı: ${item.productId}` });
      const prod = p.recordset[0];
      if (prod.StockQuantity < item.quantity) return res.status(400).json({ error: `${prod.Name}: stok kifayət etmir` });
      enriched.push({ ...item, product: prod });
    }

    const totalAmount = enriched.reduce((s,i) => s + i.product.Price * i.quantity, 0);
    const orderId     = uuidv4();
    const orderNumber = genOrderNumber();

    await query(`
      INSERT INTO Orders (OrderId,UserId,OrderNumber,TotalAmount,ShippingAmount,DeliveryAddressId,DeliverySnapshot,Note)
      VALUES (@orderId,@uid,@num,@total,0,@addrId,@snap,@note)
    `, { orderId, uid:req.user.UserId, num:orderNumber, total:totalAmount, addrId:addressId||null, snap:deliverySnapshot||null, note:note||null });

    // Vendora görə qruplaşdır
    const byVendor = {};
    for (const item of enriched) {
      const vid = item.product.VendorId;
      if (!byVendor[vid]) byVendor[vid] = [];
      byVendor[vid].push(item);
    }

    for (const [vendorId, vItems] of Object.entries(byVendor)) {
      const vR = await query('SELECT CommissionRate FROM Vendors WHERE VendorId=@vid', { vid: vendorId });
      const commissionRate = vR.recordset[0]?.CommissionRate || 10;
      const subTotal = vItems.reduce((s,i) => s + i.product.Price * i.quantity, 0);
      const vendorOrderId = uuidv4();

      await query(`
        INSERT INTO VendorOrders (VendorOrderId,OrderId,VendorId,SubTotal,CommissionRate,Status,UpdatedAt)
        VALUES (@void,@orderId,@vid,@sub,@commRate,0,GETUTCDATE())
      `, { void:vendorOrderId, orderId, vid:vendorId, sub:subTotal, commRate:commissionRate });

      for (const item of vItems) {
        await query(`
          INSERT INTO OrderItems (OrderItemId,VendorOrderId,ProductId,ProductName,UnitPrice,Unit,Quantity)
          VALUES (@iid,@void,@pid,@pname,@price,@unit,@qty)
        `, { iid:uuidv4(), void:vendorOrderId, pid:item.productId, pname:item.product.Name,
             price:item.product.Price, unit:item.product.Unit, qty:item.quantity });

        // Stoku azalt
        await query('UPDATE Products SET StockQuantity=StockQuantity-@qty WHERE ProductId=@pid',
          { qty:item.quantity, pid:item.productId });
      }

      // Satıcıya bildiriş
      await query(`
        INSERT INTO Notifications (NotificationId,UserId,Type,Title,Body,Channel,EntityType,EntityId)
        SELECT @nid, UserId, 'new_order', @title, @body, 'in_app', 'VendorOrder', @void
        FROM Vendors WHERE VendorId=@vid
      `, { nid:uuidv4(), vid:vendorId, void:vendorOrderId,
           title:'Yeni sifariş!', body:`${orderNumber} nömrəli sifariş daxil oldu.` });
    }

    // Ödəniş qeydi
    await query(`
      INSERT INTO Payments (PaymentId,OrderId,Amount,Method,Status,PaidAt)
      VALUES (@pid,@orderId,@amount,@method,'paid',GETUTCDATE())
    `, { pid:uuidv4(), orderId, amount:totalAmount, method:paymentMethod||'cash_on_delivery' });

    res.status(201).json({ ok:true, orderId, orderNumber });
  } catch(err) { console.error(err); res.status(500).json({ error: err.message || 'Server xətası' }); }
});

// PATCH /api/orders/:id/cancel — ləğv et
router.patch('/:id/cancel', authenticate, async (req, res) => {
  try {
    const vos = await query(`
      SELECT vo.VendorOrderId,vo.Status FROM VendorOrders vo
      JOIN Orders o ON o.OrderId=vo.OrderId
      WHERE vo.OrderId=@id AND o.UserId=@uid
    `, { id:req.params.id, uid:req.user.UserId });

    if (!vos.recordset.length) return res.status(404).json({ error: 'Sifariş tapılmadı' });
    if (vos.recordset.some(v => v.Status > 0)) {
      return res.status(400).json({ error: 'Artıq qəbul edilmiş sifariş ləğv edilə bilməz' });
    }
    await query("UPDATE VendorOrders SET Status=5,UpdatedAt=GETUTCDATE() WHERE OrderId=@id", { id:req.params.id });
    res.json({ ok:true });
  } catch(err) { console.error(err); res.status(500).json({ error: 'Server xətası' }); }
});

module.exports = router;
