// Vercel Function: يقرأ العدد الحقيقي من سكربت tour_status على سيرفر فايف إم ويعيده عبر https
// (لا نستخدم players.json لأنه يرجع بيانات وهمية على هذا السيرفر)
const URL_STATUS = 'http://2.56.165.38:30120/tour_status/status';

module.exports = async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Cache-Control', 'public, s-maxage=5, stale-while-revalidate=5');
  try {
    const c = new AbortController();
    const t = setTimeout(() => c.abort(), 6000);
    const r = await fetch(URL_STATUS, { signal: c.signal });
    clearTimeout(t);
    if (!r.ok) return res.status(200).json({ online: false, error: 'HTTP ' + r.status });
    const j = await r.json();
    if (typeof j.players !== 'number') return res.status(200).json({ online: false, error: 'bad-response' });
    res.status(200).json({ online: true, players: j.players, max: j.max, name: j.name });
  } catch (e) {
    const why = (e && e.cause && e.cause.code) || (e && e.name) || String(e);
    res.status(200).json({ online: false, error: why });
  }
};
