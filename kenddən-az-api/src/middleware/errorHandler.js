// ── Mərkəzi xəta idarəçisi ─────────────────────────────────────
function errorHandler(err, req, res, next) {
  console.error(`[${new Date().toISOString()}] ${req.method} ${req.path}`, err.message);

  // MSSQL xətaları
  if (err.code === 'EREQUEST') {
    return res.status(400).json({ ok: false, error: 'Verilənlər bazası sorğu xətası', detail: err.message });
  }
  if (err.code === 'ECONNREFUSED' || err.code === 'ETIMEOUT') {
    return res.status(503).json({ ok: false, error: 'Verilənlər bazasına qoşulmaq mümkün olmadı' });
  }

  // Unique constraint pozuntusu (məs: mövcud email)
  if (err.number === 2627 || err.number === 2601) {
    return res.status(409).json({ ok: false, error: 'Bu məlumat artıq mövcuddur' });
  }

  const status = err.status || 500;
  res.status(status).json({
    ok:    false,
    error: err.message || 'Daxili server xətası',
    ...(process.env.NODE_ENV === 'development' && { stack: err.stack }),
  });
}

// ── 404 handler ───────────────────────────────────────────────
function notFound(req, res) {
  res.status(404).json({ ok: false, error: `Endpoint tapılmadı: ${req.method} ${req.path}` });
}

module.exports = { errorHandler, notFound };
