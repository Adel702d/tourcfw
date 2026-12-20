// Vercel Function: حالة بث حساب تيك توك (مباشر/غير مباشر) + الصورة والاسم
// يجرب 3 طرق بالترتيب. إذا حجبها تيك توك كلها ترجع live:null مع سبب الفشل في error
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36';

async function get(url, ms = 5000) {
  const c = new AbortController();
  const t = setTimeout(() => c.abort(), ms);
  try {
    return await fetch(url, {
      signal: c.signal,
      headers: { 'user-agent': UA, 'accept-language': 'en-US,en;q=0.9', accept: '*/*', referer: 'https://www.tiktok.com/' },
    });
  } finally { clearTimeout(t); }
}

function pageJson(html) {
  const m = html.match(/<script id="__UNIVERSAL_DATA_FOR_REHYDRATION__"[^>]*>([\s\S]*?)<\/script>/);
  return m ? JSON.parse(m[1]) : null;
}

function deepFind(o, test, d = 0) {
  if (!o || typeof o !== 'object' || d > 8) return null;
  if (test(o)) return o;
  for (const k in o) { const r = deepFind(o[k], test, d + 1); if (r) return r; }
  return null;
}

module.exports = async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Cache-Control', 'public, s-maxage=30, stale-while-revalidate=60');
  const u = String((req.query && req.query.u) || '').replace(/[^\w.]/g, '').slice(0, 40);
  if (!u) return res.status(400).json({ live: null, error: 'no-user' });
  const errs = [];

  // 1) واجهة البث
  try {
    const r = await get('https://www.tiktok.com/api-live/user/room/?aid=1988&sourceType=54&uniqueId=' + u);
    const j = await r.json();
    const user = j && j.data && j.data.user;
    if (user && (user.status !== undefined || user.roomId !== undefined)) {
      let live = user.status === 2 || !!(j.data.liveRoom && j.data.liveRoom.status === 2);
      const rid = user.roomId && String(user.roomId) !== '0' ? String(user.roomId) : '';
      if (!live && rid) {
        try {
          const a = await (await get('https://webcast.tiktok.com/webcast/room/check_alive/?aid=1988&room_ids=' + rid, 5000)).json();
          live = !!(a && a.data && a.data[0] && a.data[0].alive);
        } catch (e) {}
      }
      return res.status(200).json({ live, avatar: user.avatarLarger || user.avatarMedium || '', name: user.nickname || '', src: 'live-api', dbg: { status: user.status, roomId: rid } });
    }
    // 19881007 = الحساب ما عنده بروفايل بث (غير مؤهل للبث) فهو غير مباشر
    if (j && j.statusCode === 19881007) return res.status(200).json({ live: false, src: 'no-live-profile' });
    errs.push('api:' + (j && j.statusCode !== undefined ? 'code' + j.statusCode : 'empty'));
  } catch (e) { errs.push('api:' + ((e && e.name) || 'err')); }

  // 2) صفحة البث /live
  try {
    const r = await get('https://www.tiktok.com/@' + u + '/live');
    const data = pageJson(await r.text());
    if (data) {
      const room = deepFind(data, o => o.roomId !== undefined && o.status !== undefined);
      const user = deepFind(data, o => o.uniqueId && (o.avatarLarger || o.avatarMedium));
      if (room) return res.status(200).json({ live: room.status === 2, avatar: user ? user.avatarLarger || user.avatarMedium : '', name: user ? user.nickname || '' : '', src: 'live-page' });
      errs.push('livepage:no-room');
    } else errs.push('livepage:blocked');
  } catch (e) { errs.push('livepage:' + ((e && e.name) || 'err')); }

  // 3) صفحة الحساب
  try {
    const r = await get('https://www.tiktok.com/@' + u);
    const data = pageJson(await r.text());
    const scope = (data && data['__DEFAULT_SCOPE__']) || {};
    const user = scope['webapp.user-detail'] && scope['webapp.user-detail'].userInfo && scope['webapp.user-detail'].userInfo.user;
    if (user) {
      const live = !!(user.roomId && String(user.roomId) !== '0');
      return res.status(200).json({ live, avatar: user.avatarLarger || user.avatarMedium || '', name: user.nickname || '', src: 'profile' });
    }
    errs.push(data ? 'profile:no-user' : 'profile:blocked');
  } catch (e) { errs.push('profile:' + ((e && e.name) || 'err')); }

  res.status(200).json({ live: null, error: errs.join(' | ') });
};
