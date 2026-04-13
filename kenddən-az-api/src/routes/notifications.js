const router = require('express').Router();
const { query } = require('../config/db');
const { authenticate } = require('../middleware/auth');

router.get('/', authenticate, async (req, res) => {
  try {
    const r = await query(`
      SELECT * FROM Notifications WHERE UserId=@uid OR UserId IS NULL
      ORDER BY CreatedAt DESC OFFSET 0 ROWS FETCH NEXT 50 ROWS ONLY
    `, { uid:req.user.UserId });
    res.json(r.recordset);
  } catch(err) { res.status(500).json({ error:'Server xətası' }); }
});

router.patch('/:id/read', authenticate, async (req, res) => {
  try {
    await query('UPDATE Notifications SET IsRead=1 WHERE NotificationId=@id AND UserId=@uid',
      { id:req.params.id, uid:req.user.UserId });
    res.json({ ok:true });
  } catch(err) { res.status(500).json({ error:'Server xətası' }); }
});

router.patch('/read-all', authenticate, async (req, res) => {
  try {
    await query('UPDATE Notifications SET IsRead=1 WHERE UserId=@uid AND IsRead=0', { uid:req.user.UserId });
    res.json({ ok:true });
  } catch(err) { res.status(500).json({ error:'Server xətası' }); }
});

module.exports = router;
