// Хранилище: Upstash Redis (подключается в Vercel → Storage)
// Vercel может добавить к именам настроек свою приставку (например STORAGE_), поэтому ищем по окончанию.
// Адрес и ключ берём с одной и той же приставкой
function config() {
  for (const [u, t] of [['KV_REST_API_URL', 'KV_REST_API_TOKEN'], ['REDIS_REST_URL', 'REDIS_REST_TOKEN']]) {
    const name = Object.keys(process.env).filter((k) => k.endsWith(u)).sort((a, b) => a.length - b.length)
      .find((k) => process.env[k] && process.env[k.slice(0, -u.length) + t]);
    if (name) return { url: process.env[name], token: process.env[name.slice(0, -u.length) + t] };
  }
  return null;
}

async function redis(...cmd) {
  const c = config();
  if (!c) throw new Error('База не подключена: нет KV_REST_API_URL / KV_REST_API_TOKEN');
  const r = await fetch(c.url, { method: 'POST', headers: { Authorization: 'Bearer ' + c.token }, body: JSON.stringify(cmd.map(String)) });
  const j = await r.json();
  if (j.error) throw new Error('Redis: ' + j.error);
  return j.result;
}
const parse = (s) => (s ? JSON.parse(s) : null);
const DAY = 86400;

module.exports = {
  connected: () => !!config(),
  ping: async () => (await redis('PING')) === 'PONG',
  getState: async (id) => parse(await redis('GET', 'state:' + id)),
  setState: (id, v) => redis('SET', 'state:' + id, JSON.stringify(v), 'EX', DAY),
  clearState: (id) => redis('DEL', 'state:' + id),
  getLang: (id) => redis('HGET', 'langs', id),
  setLang: (id, l) => redis('HSET', 'langs', id, l),
  getSeek: async (id) => parse(await redis('HGET', 'seekers', id)),
  setSeek: (id, v) => redis('HSET', 'seekers', id, JSON.stringify(v)),
  delSeek: (id) => redis('HDEL', 'seekers', id),
  forget: async (id) => { await redis('HDEL', 'seekers', id); await redis('HDEL', 'langs', id); await redis('DEL', 'state:' + id); },
  allSeeks: async () => {
    const flat = (await redis('HGETALL', 'seekers')) || [];
    const out = [];
    for (let i = 0; i < flat.length; i += 2) out.push({ id: flat[i], ...JSON.parse(flat[i + 1]) });
    return out;
  },
  saveCar: (id, v) => redis('SET', 'car:' + id, JSON.stringify(v), 'EX', 7 * DAY),
  getCar: async (id) => parse(await redis('GET', 'car:' + id)),
  addPhoto: async (group, file) => { await redis('RPUSH', 'album:' + group, file); await redis('EXPIRE', 'album:' + group, 7 * DAY); },
  photos: (group) => redis('LRANGE', 'album:' + group, 0, 9),
  // true только у первого, кто нажал: повторное нажатие не разошлёт машину второй раз
  claim: async (id) => (await redis('SET', 'sent:' + id, 1, 'NX', 'EX', 7 * DAY)) === 'OK'
};
