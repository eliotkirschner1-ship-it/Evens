'use strict';
const { getProps } = require('../lib/props');

module.exports = async (req, res) => {
  try {
    const q = req.query || {};
    const out = await getProps({ lg: String(q.lg || '').toUpperCase(), an: String(q.an || ''), hn: String(q.hn || ''), t: String(q.t || '') }, process.env.ODDS_API_KEY, fetch);
    // Cached 10 minutes per game so props cost few credits no matter how many people open them.
    if (!out.error) res.setHeader('Cache-Control', 'public, s-maxage=600, stale-while-revalidate=600');
    res.setHeader('Content-Type', 'application/json');
    res.status(200).send(JSON.stringify(out));
  } catch (e) {
    res.status(200).json({ error: 'provider', detail: String(e && e.message || e) });
  }
};
