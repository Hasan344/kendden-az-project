require('dotenv').config();
const express = require('express');
const cors    = require('cors');
const path    = require('path');

const app = express();

app.use(cors({
  origin:      process.env.CORS_ORIGIN || 'http://localhost:5173',
  credentials: true,
}));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Statik şəkillər
app.use('/uploads', express.static(path.join(__dirname, '../uploads')));

// Routes
app.use('/api/auth',          require('./routes/auth'));
app.use('/api/products',      require('./routes/products'));
app.use('/api/products',      require('./routes/productImages')); // ← ƏLAVƏ: :productId/images/*
app.use('/api/orders',        require('./routes/orders'));
app.use('/api/vendors',       require('./routes/vendors'));
app.use('/api/admin',         require('./routes/admin'));
app.use('/api/addresses',     require('./routes/addresses'));
app.use('/api/notifications', require('./routes/notifications'));

// Health check
app.get('/api/health', (req, res) => res.json({ status: 'ok', time: new Date() }));

// 404
app.use((req, res) => res.status(404).json({ error: `${req.method} ${req.path} tapılmadı` }));

// Global error handler
app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: 'Gözlənilməz server xətası' });
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`🚀 Kənddən.az API işləyir: http://localhost:${PORT}`);
  console.log(`   NODE_ENV: ${process.env.NODE_ENV || 'development'}`);
  console.log(`   DB: ${process.env.DB_SERVER}/${process.env.DB_NAME}`);
});