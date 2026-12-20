// Vercel Function: يجلب حالة قناة Kick (مباشر/لا) والصورة والبنر من جهة السيرفر لتجاوز حظر المتصفح
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36';

module.exports = async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Cache-Control', 'public, s-maxage=30, stale-while-revalidate=60');
  const u = String((req.query && req.query.u) || '').replace(/[^\w-]/g, '').slice(0, 40);
  if (!u) return res.status(400).json({ error: 'no-user' });
  try {
    const c = new AbortController();
    const t = setTimeout(() => c.abort(), 8000);
    const r = await fetch('https://kick.com/api/v2/channels/' + u, {
      signal: c.signal,
      headers: { 'user-agent': UA, accept: 'application/json', 'accept-language': 'en-US,en;q=0.9' },
    });
    clearTimeout(t);
    if (r.status === 404) return res.status(200).json({ __nf: 1 });
    if (!r.ok) return res.status(200).json({ error: 'HTTP ' + r.status });
    const j = await r.json();
    res.status(200).json({
      user: j.user ? { profile_pic: j.user.profile_pic || '' } : null,
      livestream: j.livestream ? { is_live: true } : null,
      banner_image: j.banner_image || null,
    });
  } catch (e) {
    res.status(200).json({ error: (e && e.name) || String(e) });
  }
};
