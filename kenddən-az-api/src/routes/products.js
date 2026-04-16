const router = require('express').Router();
const { v4: uuidv4 } = require('uuid');
const { query } = require('../config/db');
const { authenticate, requireRole, requireOwnVendor } = require('../middleware/auth');

router.get('/', async (req, res) => {
  try {
    const { categoryId, vendorId, search, minPrice, maxPrice, region, sort, page=1, limit=20 } = req.query;
    const offset = (parseInt(page)-1) * parseInt(limit);
    let where = ['p.Status = 1']; const params = {};
    if (categoryId) { where.push('p.CategoryId=@catId'); params.catId=parseInt(categoryId); }
    if (vendorId)   { where.push('p.VendorId=@vendorId'); params.vendorId=vendorId; }
    if (minPrice)   { where.push('p.Price>=@minPrice'); params.minPrice=parseFloat(minPrice); }
    if (maxPrice)   { where.push('p.Price<=@maxPrice'); params.maxPrice=parseFloat(maxPrice); }
    if (region)     { where.push('v.Region=@region'); params.region=region; }
    if (search)     { where.push('p.Name LIKE @search'); params.search=`%${search}%`; }
    const orderMap = { price_asc:'p.Price ASC', price_desc:'p.Price DESC', rating:'p.AverageRating DESC', newest:'p.CreatedAt DESC' };
    const orderBy = orderMap[sort] || 'p.CreatedAt DESC';
    const whereStr = where.join(' AND ');
    const countResult = await query(`SELECT COUNT(*) AS Total FROM Products p JOIN Vendors v ON v.VendorId=p.VendorId WHERE ${whereStr}`, params);
    const result = await query(`
      SELECT p.ProductId,p.Name,p.Description,p.Price,p.Unit,p.StockQuantity,p.MinOrderQty,p.ShippingFee,
             p.AverageRating,p.TotalReviews,p.CreatedAt,
             v.VendorId,v.StoreName,v.Region AS VendorRegion,
             c.CategoryId,c.Name AS CategoryName,
             (SELECT TOP 1 ImageUrl FROM ProductImages WHERE ProductId=p.ProductId AND IsPrimary=1) AS PrimaryImage
      FROM Products p
      JOIN Vendors v ON v.VendorId=p.VendorId
      JOIN Categories c ON c.CategoryId=p.CategoryId
      WHERE ${whereStr} ORDER BY ${orderBy}
      OFFSET @offset ROWS FETCH NEXT @limit ROWS ONLY
    `, { ...params, offset, limit: parseInt(limit) });
    res.json({ total: countResult.recordset[0].Total, page: parseInt(page), limit: parseInt(limit), products: result.recordset });
  } catch(err) { console.error(err); res.status(500).json({ error: 'Server xətası' }); }
});

router.get('/categories/all', async (req, res) => {
  try {
    const result = await query('SELECT CategoryId, Name, SortOrder, IsActive FROM Categories WHERE IsActive=1 ORDER BY SortOrder');
    res.json({ categories: result.recordset });
  } catch(err) { res.status(500).json({ error: 'Server xətası' }); }
});

router.get('/:id', async (req, res) => {
  try {
    const result = await query(`
      SELECT p.*,v.StoreName,v.Region AS VendorRegion,v.VendorId,c.Name AS CategoryName
      FROM Products p JOIN Vendors v ON v.VendorId=p.VendorId JOIN Categories c ON c.CategoryId=p.CategoryId
      WHERE p.ProductId=@id AND p.Status=1
    `, { id: req.params.id });
    if (!result.recordset.length) return res.status(404).json({ error: 'Məhsul tapılmadı' });
    const product = result.recordset[0];
    const images  = await query('SELECT ImageId,ImageUrl,IsPrimary,SortOrder FROM ProductImages WHERE ProductId=@id ORDER BY IsPrimary DESC,SortOrder', { id: req.params.id });
    const reviews = await query(`
      SELECT r.ReviewId,r.Rating,r.Comment,r.CreatedAt,u.FullName AS ReviewerName
      FROM ProductReviews r JOIN Users u ON u.UserId=r.UserId
      WHERE r.ProductId=@id AND r.IsApproved=1 ORDER BY r.CreatedAt DESC
      OFFSET 0 ROWS FETCH NEXT 20 ROWS ONLY
    `, { id: req.params.id });
    res.json({ product, images: images.recordset, reviews: reviews.recordset });
  } catch(err) { console.error(err); res.status(500).json({ error: 'Server xətası' }); }
});

router.post('/', authenticate, requireRole(2,3), requireOwnVendor, async (req, res) => {
  try {
    const { name, description, price, unit, stockQuantity, minOrderQty, shippingFee, categoryId } = req.body;
    if (!name||!price||!categoryId) return res.status(400).json({ error: 'Ad, qiymət, kateqoriya tələb olunur' });
    const productId = uuidv4();
    const vendorId  = req.vendor?.VendorId || req.body.vendorId;
    await query(`
      INSERT INTO Products (ProductId,VendorId,CategoryId,Name,Description,Price,Unit,StockQuantity,MinOrderQty,ShippingFee,Status)
      VALUES (@productId,@vendorId,@catId,@name,@desc,@price,@unit,@stock,@minQty,@shipFee,1)
    `, { productId, vendorId, catId:parseInt(categoryId), name, desc:description||null, price:parseFloat(price),
         unit:unit||'kq', stock:parseFloat(stockQuantity||0), minQty:parseFloat(minOrderQty||1), shipFee:parseFloat(shippingFee||0) });
    res.status(201).json({ ok:true, productId });
  } catch(err) { console.error(err); res.status(500).json({ error: 'Server xətası' }); }
});

router.put('/:id', authenticate, requireRole(2,3), async (req, res) => {
  try {
    const { name, description, price, unit, stockQuantity, minOrderQty, shippingFee, categoryId } = req.body;
    if (req.user.Role===2) {
      const vendor = await query('SELECT VendorId FROM Vendors WHERE UserId=@uid', { uid: req.user.UserId });
      const vId = vendor.recordset[0]?.VendorId;
      const own = await query('SELECT ProductId FROM Products WHERE ProductId=@pid AND VendorId=@vid', { pid:req.params.id, vid:vId });
      if (!own.recordset.length) return res.status(403).json({ error: 'Bu məhsul sizə aid deyil' });
    }
    await query(`
      UPDATE Products SET Name=@name,Description=@desc,Price=@price,Unit=@unit,
        StockQuantity=@stock,MinOrderQty=@minQty,ShippingFee=@shipFee,CategoryId=@catId,UpdatedAt=GETUTCDATE()
      WHERE ProductId=@id
    `, { name, desc:description||null, price:parseFloat(price), unit, stock:parseFloat(stockQuantity),
         minQty:parseFloat(minOrderQty), shipFee:parseFloat(shippingFee||0), catId:parseInt(categoryId), id:req.params.id });
    res.json({ ok:true });
  } catch(err) { console.error(err); res.status(500).json({ error: 'Server xətası' }); }
});

router.delete('/:id', authenticate, requireRole(2,3), async (req, res) => {
  try {
    await query("UPDATE Products SET Status=0 WHERE ProductId=@id", { id:req.params.id });
    res.json({ ok:true });
  } catch(err) { res.status(500).json({ error: 'Server xətası' }); }
});

router.post('/:id/reviews', authenticate, async (req, res) => {
  try {
    const { rating, comment } = req.body;
    if (!rating||rating<1||rating>5) return res.status(400).json({ error: 'Reytinq 1-5 arasında olmalıdır' });
    const dup = await query('SELECT ReviewId FROM ProductReviews WHERE ProductId=@pid AND UserId=@uid', { pid:req.params.id, uid:req.user.UserId });
    if (dup.recordset.length) return res.status(409).json({ error: 'Artıq bu məhsulu qiymətləndirmisiniz' });
    const reviewId = uuidv4();
    await query(`
      INSERT INTO ProductReviews (ReviewId,ProductId,UserId,Rating,Comment,IsApproved)
      VALUES (@reviewId,@pid,@uid,@rating,@comment,1)
    `, { reviewId, pid:req.params.id, uid:req.user.UserId, rating:parseInt(rating), comment:comment||null });
    await query(`
      UPDATE Products SET
        AverageRating=(SELECT AVG(CAST(Rating AS DECIMAL(3,2))) FROM ProductReviews WHERE ProductId=@pid AND IsApproved=1),
        TotalReviews=(SELECT COUNT(*) FROM ProductReviews WHERE ProductId=@pid AND IsApproved=1)
      WHERE ProductId=@pid
    `, { pid:req.params.id });
    res.status(201).json({ ok:true, reviewId });
  } catch(err) { console.error(err); res.status(500).json({ error: 'Server xətası' }); }
});

module.exports = router;