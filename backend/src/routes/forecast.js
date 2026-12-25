const router = require('express').Router({ mergeParams: true });
const pool = require('../config/db');
const { authenticate } = require('../middleware/auth');
const { getForecast } = require('../services/forecast');
const vrm = require('../services/vrm');

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

/** ?lat=&lon= as numbers, or null when missing or impossible. */
function parsePlace({ lat, lon }) {
  if (typeof lat !== 'string' || typeof lon !== 'string' || !lat.trim() || !lon.trim()) return null;
  const place = { latitude: Number(lat), longitude: Number(lon) };
  return Math.abs(place.latitude) <= 90 && Math.abs(place.longitude) <= 180 ? place : null;
}

// Where the boat last said it was. Until it has said so, ?lat=&lon= is used.
// Owner only, like the sensors: the forecast gives away roughly where it is.
router.get('/', authenticate, async (req, res) => {
  const { boatId } = req.params;
  if (!UUID.test(boatId)) return res.status(404).json({ error: 'Boat not found' });
  try {
    const { rows: [boat] } = await pool.query('SELECT user_id FROM boats WHERE id = $1', [boatId]);
    if (!boat) return res.status(404).json({ error: 'Boat not found' });
    if (boat.user_id !== req.user.id) return res.status(403).json({ error: 'Forbidden' });
    const { rows: [last] } = await pool.query(
      `SELECT data->'navigation.position' AS position FROM sensor_readings
       WHERE boat_id = $1 AND data->'navigation.position' IS NOT NULL ORDER BY taken_at DESC LIMIT 1`, [boatId]
    );
    // The sensor route reports it when VRM is down
    const fromVrm = (await vrm.getReading(boatId).catch(() => null))?.data['navigation.position'];
    const boatPosition = fromVrm ?? last?.position;
    const place = boatPosition ?? parsePlace(req.query);
    res.set('Cache-Control', 'private, no-store');
    if (!place) return res.json({ from: null });
    res.json({ from: boatPosition ? 'boat' : 'place', ...await getForecast(place.latitude, place.longitude) });
  } catch (err) {
    console.error('Forecast failed:', err.message);
    res.status(500).json({ error: 'Could not fetch the forecast' });
  }
});

module.exports = router;
