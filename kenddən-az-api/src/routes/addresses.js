const router = require('express').Router();
const { v4: uuidv4 } = require('uuid');
const { query } = require('../config/db');
const { authenticate } = require('../middleware/auth');

router.get('/', authenticate, async (req, res) => {
  try {
    const r = await query('SELECT * FROM UserAddresses WHERE UserId=@uid ORDER BY IsDefault DESC', { uid:req.user.UserId });
    res.json(r.recordset);
  } catch(err) { res.status(500).json({ error:'Server xətası' }); }
});

router.post('/', authenticate, async (req, res) => {
  try {
    const { title, region, city, addressLine, postalCode } = req.body;
    if (!title||!region||!city||!addressLine) return res.status(400).json({ error:'Bütün sahələr tələb olunur' });
    const addressId = uuidv4();
    await query(`
      INSERT INTO UserAddresses (AddressId,UserId,Title,Region,City,AddressLine,PostalCode,IsDefault)
      VALUES (@id,@uid,@title,@region,@city,@addr,@postal,0)
    `, { id:addressId, uid:req.user.UserId, title, region, city, addr:addressLine, postal:postalCode||null });
    res.status(201).json({ ok:true, addressId });
  } catch(err) { res.status(500).json({ error:'Server xətası' }); }
});

router.put('/:id', authenticate, async (req, res) => {
  try {
    const { title, region, city, addressLine, postalCode } = req.body;
    await query(`
      UPDATE UserAddresses SET Title=@title,Region=@region,City=@city,AddressLine=@addr,PostalCode=@postal
      WHERE AddressId=@id AND UserId=@uid
    `, { title, region, city, addr:addressLine, postal:postalCode||null, id:req.params.id, uid:req.user.UserId });
    res.json({ ok:true });
  } catch(err) { res.status(500).json({ error:'Server xətası' }); }
});

router.delete('/:id', authenticate, async (req, res) => {
  try {
    await query('DELETE FROM UserAddresses WHERE AddressId=@id AND UserId=@uid', { id:req.params.id, uid:req.user.UserId });
    res.json({ ok:true });
  } catch(err) { res.status(500).json({ error:'Server xətası' }); }
});

router.patch('/:id/default', authenticate, async (req, res) => {
  try {
    await query('UPDATE UserAddresses SET IsDefault=0 WHERE UserId=@uid', { uid:req.user.UserId });
    await query('UPDATE UserAddresses SET IsDefault=1 WHERE AddressId=@id AND UserId=@uid', { id:req.params.id, uid:req.user.UserId });
    res.json({ ok:true });
  } catch(err) { res.status(500).json({ error:'Server xətası' }); }
});

module.exports = router;
