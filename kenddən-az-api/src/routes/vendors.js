const router = require('express').Router();
const { v4: uuidv4 } = require('uuid');
const { query } = require('../config/db');
const { authenticate, requireRole, requireOwnVendor } = require('../middleware/auth');

// GET /api/vendors — ictimai siyahı
router.get('/', async (req, res) => {
  try {
    const { region, search, page=1, limit=20 } = req.query;
    const offset = (parseInt(page)-1)*parseInt(limit);
    let where = ['v.Status=1']; const params={};
    if (region) { where.push('v.Region=@region'); params.region=region; }
    if (search) { where.push('v.StoreName LIKE @search'); params.search=`%${search}%`; }
    const whereStr = where.join(' AND ');
    const result = await query(`
      SELECT v.VendorId,v.StoreName,v.StoreSlug,v.Description,v.Region,v.TotalSales,v.LogoUrl,
             (SELECT COUNT(*) FROM Products WHERE VendorId=v.VendorId AND Status=1) AS ProductCount
      FROM Vendors v WHERE ${whereStr} ORDER BY v.TotalSales DESC
      OFFSET @offset ROWS FETCH NEXT @limit ROWS ONLY
    `, { ...params, offset, limit:parseInt(limit) });
    res.json(result.recordset);
  } catch(err) { res.status(500).json({ error:'Server xətası' }); }
});

// GET /api/vendors/me
router.get('/me', authenticate, requireRole(2,3), requireOwnVendor, async (req, res) => {
  try {
    const vendorId = req.vendor.VendorId;
    const result = await query(`
      SELECT v.VendorId,v.StoreName,v.StoreSlug,v.Description,v.Region,v.Status,
             v.VOEN,v.BankIBAN,v.LogoUrl,v.CommissionRate,v.TotalSales,v.CreatedAt
      FROM Vendors v WHERE v.VendorId=@vid
    `, { vid: vendorId });
    if (!result.recordset.length) return res.status(404).json({ error:'Satıcı tapılmadı' });
    res.json({ vendor: result.recordset[0] });
  } catch(err) { res.status(500).json({ error:'Server xətası' }); }
});

// GET /api/vendors/me/dashboard
router.get('/me/dashboard', authenticate, requireRole(2,3), requireOwnVendor, async (req, res) => {
  try {
    const vendorId = req.vendor.VendorId;

    const vendorResult = await query(`
      SELECT v.VendorId,v.StoreName,v.StoreSlug,v.Description,v.Region,v.Status,
             v.VOEN,v.BankIBAN,v.LogoUrl,v.CommissionRate,v.TotalSales,v.CreatedAt
      FROM Vendors v WHERE v.VendorId=@vid
    `, { vid: vendorId });

    const vOrders = await query(`
      SELECT vo.VendorOrderId,vo.OrderId,vo.SubTotal,vo.CommissionAmount,vo.NetPayable,
             vo.Status,vo.TrackingCode,vo.UpdatedAt
      FROM VendorOrders vo WHERE vo.VendorId=@vid ORDER BY vo.UpdatedAt DESC
    `, { vid: vendorId });

    for (const vo of vOrders.recordset) {
      const items = await query(
        'SELECT * FROM OrderItems WHERE VendorOrderId=@void',
        { void: vo.VendorOrderId }
      );
      vo.items = items.recordset;
    }

    const payouts = await query(
      'SELECT * FROM VendorPayouts WHERE VendorId=@vid ORDER BY RequestedAt DESC',
      { vid: vendorId }
    );

    res.json({
      vendor:       vendorResult.recordset[0] || null,
      vendorOrders: vOrders.recordset,
      payouts:      payouts.recordset,
    });
  } catch(err) { res.status(500).json({ error:'Server xətası' }); }
});

// GET /api/vendors/:id — ictimai mağaza
router.get('/:id', async (req, res) => {
  try {
    const r = await query(`
      SELECT v.*,
        (SELECT COUNT(*) FROM Products WHERE VendorId=v.VendorId AND Status=1) AS ProductCount,
        (SELECT AVG(CAST(pr.Rating AS DECIMAL(3,2))) FROM ProductReviews pr
          JOIN Products p ON p.ProductId=pr.ProductId
          WHERE p.VendorId=v.VendorId AND pr.IsApproved=1) AS AvgRating
      FROM Vendors v WHERE v.VendorId=@id AND v.Status=1
    `, { id:req.params.id });
    if (!r.recordset.length) return res.status(404).json({ error:'Mağaza tapılmadı' });
    const products = await query(`
      SELECT p.ProductId,p.Name,p.Price,p.Unit,p.AverageRating,p.TotalReviews,p.StockQuantity,
             p.CategoryId, c.Name AS CategoryName,
             (SELECT TOP 1 ImageUrl FROM ProductImages WHERE ProductId=p.ProductId AND IsPrimary=1) AS PrimaryImage
      FROM Products p JOIN Categories c ON c.CategoryId=p.CategoryId
      WHERE p.VendorId=@id AND p.Status=1 ORDER BY p.CreatedAt DESC
    `, { id:req.params.id });
    res.json({ ...r.recordset[0], products: products.recordset });
  } catch(err) { res.status(500).json({ error:'Server xətası' }); }
});

// POST /api/vendors/register
router.post('/register', authenticate, async (req, res) => {
  try {
    const existing = await query('SELECT VendorId FROM Vendors WHERE UserId=@uid', { uid:req.user.UserId });
    if (existing.recordset.length) return res.status(409).json({ error:'Artıq mağazanız var' });
    const { storeName, description, voen, region, bankIBAN } = req.body;
    if (!storeName||!region) return res.status(400).json({ error:'Mağaza adı və bölgə tələb olunur' });
    const vendorId = uuidv4();
    const slug = storeName.toLowerCase().replace(/\s+/g,'-').replace(/[^a-z0-9-]/g,'') + '-' + vendorId.slice(0,6);
    await query(`
      INSERT INTO Vendors (VendorId,UserId,StoreName,StoreSlug,Description,VOEN,Region,BankIBAN,Status,CommissionRate)
      VALUES (@vid,@uid,@name,@slug,@desc,@voen,@region,@iban,0,10)
    `, { vid:vendorId, uid:req.user.UserId, name:storeName, slug, desc:description||null,
         voen:voen||null, region, iban:bankIBAN||null });
    await query('UPDATE Users SET Role=2 WHERE UserId=@uid AND Role=1', { uid:req.user.UserId });
    res.status(201).json({ ok:true, vendorId });
  } catch(err) { res.status(500).json({ error:'Server xətası' }); }
});

// PATCH /api/vendors/orders/:voId/status
router.patch('/orders/:voId/status', authenticate, requireRole(2,3), requireOwnVendor, async (req, res) => {
  try {
    const { status, trackingCode } = req.body;
    await query(`
      UPDATE VendorOrders SET Status=@s, TrackingCode=@tc, UpdatedAt=GETUTCDATE()
      WHERE VendorOrderId=@voId AND VendorId=@vid
    `, { s:parseInt(status), tc:trackingCode||null, voId:req.params.voId, vid:req.vendor.VendorId });

    if (parseInt(status) === 4) {
      const vo = await query('SELECT SubTotal,CommissionRate FROM VendorOrders WHERE VendorOrderId=@voId', { voId:req.params.voId });
      if (vo.recordset.length) {
        const { SubTotal, CommissionRate } = vo.recordset[0];
        const commission = SubTotal * (CommissionRate / 100);
        const net = SubTotal - commission;
        await query(`
          UPDATE VendorOrders SET CommissionAmount=@comm, NetPayable=@net WHERE VendorOrderId=@voId
        `, { comm:commission, net, voId:req.params.voId });
        await query(`
          UPDATE Vendors SET TotalSales=TotalSales+@sub WHERE VendorId=@vid
        `, { sub:SubTotal, vid:req.vendor.VendorId });
      }
    }
    res.json({ ok:true });
  } catch(err) { res.status(500).json({ error:'Server xətası' }); }
});

// POST /api/vendors/payouts
router.post('/payouts', authenticate, requireRole(2,3), requireOwnVendor, async (req, res) => {
  try {
    const { amount } = req.body;
    if (!amount || amount <= 0) return res.status(400).json({ error:'Məbləğ tələb olunur' });
    const payoutId = uuidv4();
    await query(`
      INSERT INTO VendorPayouts (PayoutId,VendorId,Amount,Status,RequestedAt)
      VALUES (@pid,@vid,@amount,'pending',GETUTCDATE())
    `, { pid:payoutId, vid:req.vendor.VendorId, amount:parseFloat(amount) });
    res.status(201).json({ ok:true, payoutId });
  } catch(err) { res.status(500).json({ error:'Server xətası' }); }
});

module.exports = router;