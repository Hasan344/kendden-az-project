require('dotenv').config();
const express = require('express');
const cors    = require('cors');
const path    = require('path');
const { testConnection } = require('./db/connection');
const { errorHandler, notFound } = require('./middleware/errorHandler');

// Route-lar
const authRoutes          = require('./routes/auth');
const productRoutes       = require('./routes/products');
const productImagesRoutes = require('./routes/productImages'); // ← YENİ
const orderRoutes         = require('./routes/orders');
const vendorRoutes        = require('./routes/vendors');
const adminRoutes         = require('./routes/admin');
const miscRoutes          = require('./routes/misc');

const app  = express();
const PORT = process.env.PORT || 3001;

// ── Middleware-lər ─────────────────────────────────────────────
app.use(cors({
  origin:      process.env.CORS_ORIGIN || 'http://localhost:5173',
  credentials: true,
  methods:     ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
}));

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// ── Statik şəkillər (multer yüklədikləri) ──────────────────────
app.use('/uploads', express.static(path.join(__dirname, '../uploads')));

// ── Request logger (development) ───────────────────────────────
if (process.env.NODE_ENV === 'development') {
  app.use((req, res, next) => {
    const start = Date.now();
    res.on('finish', () => {
      const color = res.statusCode >= 400 ? '\x1b[31m' : '\x1b[32m';
      console.log(`${color}${req.method}\x1b[0m ${req.path} → ${res.statusCode} (${Date.now() - start}ms)`);
    });
    next();
  });
}

// ── Health check ───────────────────────────────────────────────
app.get('/api/health', async (req, res) => {
  const dbOk = await testConnection();
  res.status(dbOk ? 200 : 503).json({
    ok:     dbOk,
    status: dbOk ? 'healthy' : 'db_unreachable',
    time:   new Date().toISOString(),
  });
});

// ── API Route-lar ──────────────────────────────────────────────
app.use('/api/auth',     authRoutes);
app.use('/api/products', productRoutes);
app.use('/api/products', productImagesRoutes);  // ← :productId/images/*
app.use('/api/orders',   orderRoutes);
app.use('/api/vendors',  vendorRoutes);
app.use('/api/admin',    adminRoutes);
app.use('/api',          miscRoutes);   // addresses + notifications

// ── 404 + Xəta idarəçiləri ────────────────────────────────────
app.use(notFound);
app.use(errorHandler);

// ── Server başlat ──────────────────────────────────────────────
app.listen(PORT, async () => {
  console.log(`\n🚀 Kənddən.az API → http://localhost:${PORT}`);
  console.log(`📋 Environment: ${process.env.NODE_ENV || 'development'}`);
  console.log(`🌐 CORS origin: ${process.env.CORS_ORIGIN || 'http://localhost:5173'}\n`);
  await testConnection();
});