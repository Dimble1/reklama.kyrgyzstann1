// Запуск: node --test
const test = require('node:test'), assert = require('node:assert');
Object.assign(process.env, { TELEGRAM_BOT_TOKEN: 'x', ADMIN_IDS: '1', KV_REST_API_URL: 'http://db', KV_REST_API_TOKEN: 'x', USD_KGS: '87' });
const M = require('../lib/match'), handle = require('../lib/bot'), hook = require('../api/telegram');

const kv = {}, h = {}, lists = {}; let out = [], blocked = null;
global.fetch = async (url, o) => {
  const b = JSON.parse(o.body); let result = null;
  if (url === 'http://db') {
    const [c, k, a, v] = b;
    if (c === 'GET') result = kv[k] ?? null;
    if (c === 'SET') { if (b.includes('NX') && kv[k]) result = null; else { kv[k] = a; result = 'OK'; } }
    if (c === 'DEL') delete kv[k];
    if (c === 'HSET') (h[k] ??= {})[a] = v;
    if (c === 'HGET') result = h[k]?.[a] ?? null;
    if (c === 'HDEL') delete h[k]?.[a];
    if (c === 'HGETALL') result = Object.entries(h[k] || {}).flat();
    if (c === 'RPUSH') (lists[k] ??= []).push(a);
    if (c === 'LRANGE') result = lists[k] || [];
    return { json: async () => ({ result }) };
  }
  out.push({ m: url.split('/').pop(), ...b });
  return { json: async () => (String(b.chat_id) === blocked ? { ok: false, error_code: 403 } : { ok: true }) };
};
let mid = 100;
const say = async (id, text, extra) => { out = []; await handle({ message: { message_id: ++mid, chat: { id, type: 'private' }, from: { id }, text, ...extra } }); return out; };
const tap = async (id, data) => { out = []; await handle({ callback_query: { id: 'q', data, from: { id }, message: { message_id: 1, chat: { id, type: 'private' } } } }); return out; };
const last = () => out[out.length - 1];
const got = (id) => out.filter((x) => +x.chat_id === id).pop();

test('цена', () => {
  const p = (s) => { const x = M.findPrice(s); return x && x.amount + x.cur; };
  assert.equal(p('Honda Fit 2008, 7500$, Бишкек'), '7500USD');
  assert.equal(p('Fit 2008 7 500 $'), '7500USD');
  assert.equal(p('$8000'), '8000USD');
  assert.equal(p('650 000 сом'), '650000KGS');
  assert.equal(p('650 тыс сом'), '650000KGS');
  assert.equal(p('1,2 млн сом'), '1200000KGS');
  assert.equal(p('700 миң сом'), '700000KGS');
  assert.equal(p('Honda Fit, 2008, 7500, Бишкек, 0700115233'), '7500USD');
  assert.equal(p('Honda Fit 2008, Бишкек, 0700115233'), null);
});
test('марка и город', () => {
  assert.ok(M.makeFits('Хонда Фит', 'Honda Fit 2008'));
  assert.ok(M.makeFits('Hunday Sonata', 'Hyundai Sonata') === false);
  assert.ok(M.makeFits('Toyta Camri', 'Toyota Camry'));
  assert.ok(M.makeFits('мерс', 'Mercedes-Benz E211'));
  assert.ok(!M.makeFits('Honda Fit', 'Honda Civic'));
  assert.equal(M.findCity('Fit, Ош шаары'), 'osh');
  assert.equal(M.findCity('хорошая машина'), null);
  assert.equal(M.findCity('кара-балта'), 'karabalta');
});
test('покупатели, подбор и рассылка', async () => {
  await say(10, '/start'); await tap(10, 'lang:ru');
  await say(10, 'Honda Fit'); await say(10, 'дорого'); assert.match(last().text, /Не понял сумму/);
  await say(10, '8000$'); await say(10, 'не знаю'); assert.match(last().text, /С какого года/); await say(10, '2005'); await tap(10, 'vol:1.5'); await tap(10, 'city:bishkek'); assert.match(got(10).text, /Honda Fit, до 8 000 \$\nГод: от 2005\nОбъём: 1.5\nГород: Бишкек/);
  await tap(11, 'lang:ky'); await say(11, 'Хонда фит, 2005, 1.5, 700000 сом, Бишкек'); assert.match(got(11).text, /700 000 сом чейин/);
  await tap(12, 'lang:ru'); await say(12, 'Honda Fit, 2005, 1.5, 5000$, Бишкек'); // дёшево
  await tap(13, 'lang:ru'); await say(13, 'Honda Fit, 2005, 1.5, 9000$, Ош');      // другой город
  await tap(14, 'lang:ru'); await say(14, 'любая, 2005, 1.5, 9000$, любой');
  await tap(15, 'lang:ru'); await say(15, 'Toyota Camry, 2005, 1.5, 9000$, Бишкек');
  await tap(16, 'lang:ru'); await say(16, 'Honda Fit, 2005, 1.5, 9000$, Бишкек'); h.seekers[16] = h.seekers[16].replace(/"ts":\d+/, '"ts":1'); // старая

  const photo = [{ file_id: 'small' }, { file_id: 'A' }], cap = 'Honda Fit 2008, 1.5, 7500$, Бишкек';
  await say(99, undefined, { photo, caption: cap }); assert.ok(!out.some((x) => /Отправить/.test(x.text)), 'не админ');
  await say(1, undefined, { photo, caption: cap });
  assert.match(last().text, /Подходит покупателям: 3/); assert.equal(h.seekers[16], undefined);
  const data = last().reply_markup.inline_keyboard[0][0].callback_data;
  await tap(10, data); assert.ok(!out.some((x) => x.m === 'sendPhoto'), 'чужое нажатие');
  blocked = '14'; await tap(1, data); blocked = null;
  assert.deepEqual(out.filter((x) => x.m === 'sendPhoto').map((x) => +x.chat_id).sort(), [10, 11, 14]);
  assert.match(last().text, /2 из 3/); assert.equal(h.seekers[14], undefined);
  await tap(1, data); assert.match(last().text, /уже отправлена/);

  await say(1, undefined, { photo, caption: cap, media_group_id: 'g' }); const d2 = last().reply_markup.inline_keyboard[0][0].callback_data;
  await say(1, undefined, { photo: [{ file_id: 'B' }], media_group_id: 'g' }); assert.equal(out.length, 0);
  await tap(1, d2); assert.equal(out.find((x) => x.m === 'sendMediaGroup').media.length, 2);

  await say(1, '/find хонда фит'); assert.match(last().text, /ищут: 4/);
  await say(10, '/find Honda'); assert.ok(!/ищут/.test(last().text || ''));
  await say(10, '/stop'); assert.equal(h.seekers[10], undefined);
});
test('заявка на сайте после подтверждения', async () => {
  const site = async () => { let r; await require('../api/wanted')({}, { setHeader() {}, status: () => ({ json: (x) => { r = x; } }) }); return r; };
  h.seekers = {};
  await tap(20, 'lang:ru'); await say(20, 'Lexus RX, 2010, 3.5, 15000$, Ош');
  const ask = out.find((x) => String(x.chat_id) === '1'); assert.match(ask.text, /Lexus RX.*\nГод: от 2010\nОбъём: 3.5\nГород: Ош\n\nПоказать на сайте/);
  const show = ask.reply_markup.inline_keyboard[0][0].callback_data;
  assert.ok(Buffer.byteLength(show) <= 64); assert.deepEqual(await site(), []);
  await tap(20, show); assert.deepEqual(await site(), [], 'покупатель не может одобрить сам');
  await tap(1, show); assert.match(got(20).text, /появилась на сайте ✅\n\nLexus RX, до 15 000 \$/); assert.deepEqual(await site(), [{ make: 'Lexus RX', budget: '15 000 $', year: 2010, volume: '3.5', city: 'Ош' }]);
  const hide = last().reply_markup.inline_keyboard[0][0].callback_data;
  await tap(1, hide); assert.deepEqual(await site(), []);
  await tap(1, show); await new Promise((r) => setTimeout(r, 3));
  await say(20, '/start'); await tap(20, 'lang:ru'); await say(20, 'другой текст, 2010, 2.0, 100000$, любой');
  assert.deepEqual(await site(), [], 'изменённую заявку надо одобрить заново');
  await tap(1, show); assert.match(last().text, /уже изменил/); assert.deepEqual(await site(), []);
});
test('заявка со страницы сайта', async () => {
  const code = (s) => Buffer.from([...s].map((c) => (c < '\x80' ? c.charCodeAt() : c.charCodeAt() - 0x410 + 128))).toString('base64url');
  await say(30, '/start ' + code('r|Хонда Фит|700000s|2|2008|15'));
  assert.match(got(30).text, /Хонда Фит, до 700 000 сом\nГод: от 2008\nОбъём: 1.5\nГород: Ош/);
  await say(32, '/start ' + code('k|BMW|9000$|0||e')); assert.match(got(32).text, /Каалаган жыл\nКөлөмү: Электро/);
  assert.ok(code('r|' + 'ю'.repeat(24) + '|99999999s|10|2008|15').length <= 64);
  for (const bad of ['мусор', code('r|Honda|0$|1||'), code('x|Honda|5$|1||'), code('r|Honda|5000$|99||'), code('r|Honda|5000$|1|20|')]) {
    await say(31, '/start ' + bad); assert.equal(h.seekers[31], undefined); assert.match(got(31).text, /Выберите язык/);
  }
});
test('год и объём', async () => {
  assert.equal(M.findYear('Fit 2008 1.5 7 500$'), 2008); assert.equal(M.findYear('Fit, 2000$'), null); assert.equal(M.findYear('0700200812'), null);
  assert.equal(M.findVolume('Fit 2008, 1,5, 7500$'), 1.5); assert.equal(M.findVolume('1.2 млн сом'), null); assert.equal(M.findVolume('BMW 3.0d'), 3);
  assert.equal(M.findVolume('2 л'), 2); assert.equal(M.findVolume('1500 куб'), 1.5); assert.equal(M.findVolume('Zeekr, электро'), 'e'); assert.equal(M.findVolume('7.500$'), null);
  assert.deepEqual(M.findPrice('Honda Fit 2008 1.5 7500$'), { amount: 7500, cur: 'USD' }); assert.deepEqual(M.findPrice('Fit, 2008, 1.5, 7500, Ош'), { amount: 7500, cur: 'USD' });
  assert.ok(M.makeFits('Honda Fit 1.5 2008', 'Honda Fit, 2010, 1.3'));
  const car = { text: 'Honda Fit', price: { amount: 7000, cur: 'USD' }, city: 'osh', year: 2008, volume: 1.5 }, s = { make: 'Honda Fit', budget: { amount: 8000, cur: 'USD' }, city: 'any' };
  const ok = (x) => M.fits({ ...s, ...x }, car, 87);
  assert.deepEqual([ok({}), ok({ year: 2008 }), ok({ year: 2009 }), ok({ volume: 1.5 }), ok({ volume: 1.6 }), ok({ volume: 1.3 }), ok({ volume: 'e' })], [true, true, false, true, true, false, false]);
  // в подписи нет года и объёма: бот просит дописать, фото второй раз не нужно
  await say(1, undefined, { photo: [{ file_id: 'Z' }], caption: 'BMW X5, 9000$, Ош' }); assert.match(last().text, /Уточните год, объём\./);
  await say(1, '2009'); assert.match(last().text, /Уточните объём\./);
  await say(1, '3.0'); assert.match(last().text, /Год: 2009\nОбъём: 3.0\nЦена: 9 000 \$\nГород: Ош/);
});
test('чужие запросы отклоняются', async () => {
  let code; await hook({ headers: {}, body: {} }, { status: (c) => { code = c; return { end() {} }; } }); assert.equal(code, 403);
});
test('настройки базы с приставкой', () => {
  const { connected } = require('../lib/store'), e = process.env, u = e.KV_REST_API_URL;
  delete e.KV_REST_API_URL; assert.equal(connected(), false);
  e.STORAGE_KV_REST_API_URL = 'http://db'; assert.equal(connected(), false, 'адрес без своего ключа');
  e.STORAGE_KV_REST_API_TOKEN = 'x'; assert.equal(connected(), true);
  delete e.STORAGE_KV_REST_API_URL; delete e.STORAGE_KV_REST_API_TOKEN; e.KV_REST_API_URL = u;
});
test('подключение после смены адреса сайта', async () => {
  const old = global.fetch; let hook, text;
  process.env.VERCEL_PROJECT_PRODUCTION_URL = 'old.app';
  global.fetch = async (u, o) => {
    if (u === 'https://old.app/api/bot') return { status: 307, headers: new Headers({ location: 'https://new.app/api/bot' }) };
    if (u === 'https://new.app/api/bot') return { status: 200, headers: new Headers() };
    if (u.endsWith('/setWebhook')) hook = JSON.parse(o.body).url;
    return { json: async () => ({ ok: true, result: 'PONG' }) };
  };
  await require('../api/setup')({}, { setHeader() {}, status: () => ({ send: (s) => { text = s; } }) });
  global.fetch = old;
  assert.equal(hook, 'https://new.app/api/telegram'); assert.equal(text, 'Бот подключён: new.app');
});
test('администратор меняет и удаляет заявки', async () => {
  h.seekers = {};
  const keys = () => last().reply_markup.inline_keyboard.flat(), press = (name) => tap(1, keys().find((b) => b.text.includes(name)).callback_data);
  await tap(40, 'lang:ru'); await say(40, 'Хонда Фит, 2008, 1.5, 8000$, Бишкек');
  await tap(41, 'lang:ky'); await say(41, 'BMW, 2010, 3.0, 9000$, Ош');
  await say(1, '/buyers'); assert.match(last().text, /Заявок: 2, на сайте: 0/); assert.ok(keys().every((b) => Buffer.byteLength(b.callback_data) <= 64));
  await press('Хонда'); assert.equal(last().m, 'editMessageText');
  await press('Марка'); await say(1, 'Honda Fit'); assert.match(last().text, /Honda Fit, до 8 000/); assert.equal(got(40), undefined, 'пока не сообщаем');
  await press('Бюджет'); await say(1, 'ой'); assert.match(last().text, /Не понял/); await say(1, '7000$'); assert.match(last().text, /до 7 000 \$/);
  await press('Год'); await press('2010+'); await press('Объём'); await press('Любой'); await press('Город'); assert.ok(keys().every((b) => Buffer.byteLength(b.callback_data) <= 64)); await press('Жалал-Абад');
  assert.match(last().text, /Год: от 2010\nОбъём: Любой объём\nГород: Жалал-Абад[^]*ещё не знает/);
  await press('Сообщить'); assert.match(got(40).text, /Вашу заявку уточнили:\n\nHonda Fit, до 7 000/); assert.ok(!/не знает/.test(last().text));
  await press('Марка'); await say(1, '/buyers'); await say(1, 'Toyota'); assert.ok(!/Toyota/.test(h.seekers[40]), 'команда отменяет изменение');
  await say(1, '/buyers'); await press('Honda'); const old = keys().find((b) => b.text.includes('Удалить')).callback_data;
  await tap(41, old); assert.ok(h.seekers[40], 'чужой не удалит');
  await tap(1, old); assert.ok(h.seekers[40], 'сначала спросит'); await press('Да, удалить'); assert.equal(h.seekers[40], undefined); assert.match(got(40).text, /заявка удалена/);
  await tap(1, old); assert.match(last().text, /уже нет/);
  await say(1, '/buyers'); await press('BMW'); blocked = '41'; await press('Показать'); blocked = null; assert.match(last().text, /заблокировал/); assert.equal(h.seekers[41], undefined);
  h.seekers = {}; for (let i = 0; i < 10; i++) { await tap(50 + i, 'lang:ru'); await say(50 + i, 'Audi, 2010, 2.0, 9000$, Ош'); }
  await say(1, '/buyers'); assert.equal(keys().length, 9); await press('Дальше'); assert.equal(keys().length, 3);
});
