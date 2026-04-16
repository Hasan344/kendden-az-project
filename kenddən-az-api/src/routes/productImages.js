// ═══════════════════════════════════════════════════════════════
//  kenddən-az-api/src/routes/productImages.js
//  Məhsul şəkilləri üçün CRUD: upload, list, primary, delete
//  Bağlandığı yer:  app.use('/api/products', productImagesRoutes)
//  Endpoint prefix: /api/products/:productId/images/...
// ═══════════════════════════════════════════════════════════════

const router = require('express').Router({ mergeParams: true });
const multer = require('multer');
const path   = require('path');
const fs     = require('fs');
const { v4: uuidv4 } = require('uuid');
const { query } = require('../config/db');
const { authenticate, requireRole } = require('../middleware/auth');

// ── Upload qovluğunu zəmanətlə ──────────────────────────────────
const UPLOAD_DIR = path.join(__dirname, '../../uploads/products');
if (!fs.existsSync(UPLOAD_DIR)) fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const MAX_MB = parseInt(process.env.MAX_FILE_SIZE_MB || '5', 10);
const ALLOWED_MIME = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

// ── Multer konfiqurasiya ────────────────────────────────────────
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOAD_DIR),
  filename:    (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    cb(null, `${Date.now()}-${uuidv4().slice(0, 8)}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: MAX_MB * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (!ALLOWED_MIME.includes(file.mimetype)) {
      return cb(new Error('Yalnız JPEG, PNG, WebP və GIF fayllara icazə var'));
    }
    cb(null, true);
  },
});

// ── Məhsul sahibliyi yoxlaması (vendor yalnız öz məhsuluna toxuna bilər) ──
async function assertProductOwnership(req, res, next) {
  try {
    const productId = req.params.productId;
    // Admin (Role=3) hər şeyi edə bilər
    if (req.user.Role === 3) return next();

    const r = await query(`
      SELECT p.ProductId
      FROM Products p
      JOIN Vendors v ON v.VendorId = p.VendorId
      WHERE p.ProductId = @pid AND v.UserId = @uid
    `, { pid: productId, uid: req.user.UserId });

    if (!r.recordset.length) {
      return res.status(403).json({ error: 'Bu məhsul sizə aid deyil' });
    }
    next();
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server xətası' });
  }
}

// Faylları diskdən silmək üçün yardımçı
function removeFileIfLocal(imageUrl) {
  if (!imageUrl || !imageUrl.startsWith('/uploads/')) return;
  const filePath = path.join(__dirname, '../..', imageUrl);
  fs.unlink(filePath, (err) => {
    if (err && err.code !== 'ENOENT') console.error('Fayl silinmədi:', err.message);
  });
}

// ═══════════════════════════════════════════════════════════════
// GET /api/products/:productId/images — məhsulun bütün şəkilləri
// ═══════════════════════════════════════════════════════════════
router.get('/:productId/images', async (req, res) => {
  try {
    const r = await query(`
      SELECT ImageId, ImageUrl, IsPrimary, SortOrder
      FROM ProductImages
      WHERE ProductId = @pid
      ORDER BY IsPrimary DESC, SortOrder ASC
    `, { pid: req.params.productId });
    res.json({ images: r.recordset });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server xətası' });
  }
});

// ═══════════════════════════════════════════════════════════════
// POST /api/products/:productId/images — bir və ya bir neçə şəkil
//   • multipart/form-data, field adı: "images" (max 8 fayl)
//   • İlk yükləmə avtomatik primary olur
// ═══════════════════════════════════════════════════════════════
router.post(
  '/:productId/images',
  authenticate,
  requireRole(2, 3),
  assertProductOwnership,
  (req, res) => {
    // Multer xətalarını gözəl cavaba çevirmək üçün middleware-i manual çağırırıq
    upload.array('images', 8)(req, res, async (mErr) => {
      if (mErr) {
        if (mErr.code === 'LIMIT_FILE_SIZE') {
          return res.status(400).json({ error: `Fayl çox böyükdür (max ${MAX_MB} MB)` });
        }
        return res.status(400).json({ error: mErr.message || 'Fayl yükləmə xətası' });
      }

      if (!req.files || req.files.length === 0) {
        return res.status(400).json({ error: 'Heç bir fayl göndərilmədi' });
      }

      try {
        const productId = req.params.productId;

        // Mövcud şəkillər var mı? (Primary flag-ı üçün)
        const existing = await query(
          'SELECT COUNT(*) AS C FROM ProductImages WHERE ProductId = @pid',
          { pid: productId }
        );
        const hasExisting = existing.recordset[0].C > 0;

        const maxSortResult = await query(
          'SELECT ISNULL(MAX(SortOrder), -1) AS M FROM ProductImages WHERE ProductId = @pid',
          { pid: productId }
        );
        let nextSort = maxSortResult.recordset[0].M + 1;

        const inserted = [];
        for (let i = 0; i < req.files.length; i++) {
          const file = req.files[i];
          const imageId  = uuidv4();
          const imageUrl = `/uploads/products/${file.filename}`;
          // Əgər heç bir şəkil yoxdursa və bu ilkidirsə → primary
          const isPrimary = !hasExisting && i === 0 ? 1 : 0;

          await query(`
            INSERT INTO ProductImages (ImageId, ProductId, ImageUrl, IsPrimary, SortOrder)
            VALUES (@iid, @pid, @url, @prim, @sort)
          `, {
            iid: imageId,
            pid: productId,
            url: imageUrl,
            prim: isPrimary,
            sort: nextSort++,
          });

          inserted.push({ ImageId: imageId, ImageUrl: imageUrl, IsPrimary: isPrimary, SortOrder: nextSort - 1 });
        }

        res.status(201).json({ ok: true, images: inserted });
      } catch (err) {
        console.error(err);
        // Yüklənən faylları DB xətası halında təmizlə
        (req.files || []).forEach(f => removeFileIfLocal(`/uploads/products/${f.filename}`));
        res.status(500).json({ error: 'Server xətası' });
      }
    });
  }
);

// ═══════════════════════════════════════════════════════════════
// PATCH /api/products/:productId/images/:imageId/primary
//   • Bu şəkli primary et, digərlərini sıfırla
// ═══════════════════════════════════════════════════════════════
router.patch(
  '/:productId/images/:imageId/primary',
  authenticate,
  requireRole(2, 3),
  assertProductOwnership,
  async (req, res) => {
    try {
      const { productId, imageId } = req.params;

      // Şəkil həqiqətən bu məhsula aiddirmi?
      const chk = await query(
        'SELECT ImageId FROM ProductImages WHERE ImageId = @iid AND ProductId = @pid',
        { iid: imageId, pid: productId }
      );
      if (!chk.recordset.length) {
        return res.status(404).json({ error: 'Şəkil tapılmadı' });
      }

      await query(
        'UPDATE ProductImages SET IsPrimary = 0 WHERE ProductId = @pid',
        { pid: productId }
      );
      await query(
        'UPDATE ProductImages SET IsPrimary = 1 WHERE ImageId = @iid',
        { iid: imageId }
      );
      res.json({ ok: true });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: 'Server xətası' });
    }
  }
);

// ═══════════════════════════════════════════════════════════════
// DELETE /api/products/:productId/images/:imageId
//   • Faylı diskdən və DB-dən silir
//   • Əgər silinən primary idisə → qalan ən köhnəni primary et
// ═══════════════════════════════════════════════════════════════
router.delete(
  '/:productId/images/:imageId',
  authenticate,
  requireRole(2, 3),
  assertProductOwnership,
  async (req, res) => {
    try {
      const { productId, imageId } = req.params;

      const r = await query(
        'SELECT ImageUrl, IsPrimary FROM ProductImages WHERE ImageId = @iid AND ProductId = @pid',
        { iid: imageId, pid: productId }
      );
      if (!r.recordset.length) {
        return res.status(404).json({ error: 'Şəkil tapılmadı' });
      }
      const { ImageUrl, IsPrimary } = r.recordset[0];

      await query('DELETE FROM ProductImages WHERE ImageId = @iid', { iid: imageId });
      removeFileIfLocal(ImageUrl);

      // Primary silindisə → qalan ilkini primary et
      if (IsPrimary) {
        const remaining = await query(`
          SELECT TOP 1 ImageId FROM ProductImages
          WHERE ProductId = @pid ORDER BY SortOrder ASC
        `, { pid: productId });
        if (remaining.recordset.length) {
          await query(
            'UPDATE ProductImages SET IsPrimary = 1 WHERE ImageId = @iid',
            { iid: remaining.recordset[0].ImageId }
          );
        }
      }

      res.json({ ok: true });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: 'Server xətası' });
    }
  }
);

module.exports = router;