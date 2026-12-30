const { tg } = require('./telegram');
const db = require('./store');
const M = require('./match');

const WHATSAPP = '996771115233';
const LIVES = 60 * 86400e3; // заявка покупателя действует 60 дней
const rate = () => Number(process.env.USD_KGS) || 87.45;
const admins = () => (process.env.ADMIN_IDS || '').split(/[\s,]+/).filter(Boolean);
const isAdmin = (id) => admins().includes(String(id));

const T = {
  ky: {
    make: 'Кандай унаа издеп жатасыз? Маркасын жазыңыз.\n\nМисалы: Honda Fit\n\nЖе баарын бир билдирүү менен: Honda Fit, 2008, 1.5, 8000$, Бишкек',
    budget: 'Бюджетиңиз канчага чейин? Мисалы: 8000$ же 700000 сом',
    budgetBad: 'Сумманы түшүнбөдүм. Мындай жазыңыз: 8000$ же 700000 сом',
    year: 'Кайсы жылдан баштап? Тандаңыз же жазыңыз, мисалы: 2008', yearAny: 'Каалаган жыл', yearL: 'Жылы', yearFrom: (y) => y + '-жылдан',
    vol: 'Кыймылдаткычтын көлөмү канча? Тандаңыз же жазыңыз, мисалы: 1.5', volAny: 'Каалаган көлөм', volL: 'Көлөмү', ev: 'Электро',
    city: 'Кайсы шаардан издейбиз?', any: 'Баары бир', anyMake: 'Каалаган унаа',
    done: (s) => 'Жазып алдым ✅\n\n' + s + '\n\nЫлайыктуу унаа чыкканда ушул жерге жөнөтөм. Издөө 60 күн иштейт.\n\nСурамыңыз сайтка чыгышы мүмкүн: унаа, бюджет жана шаар гана, атыңыз менен байланышыңыз көрсөтүлбөйт.',
    upTo: 'чейин', cityL: 'Шаар', change: 'Өзгөртүү', stop: 'Издөөнү токтотуу',
    stopped: 'Издөө токтотулду, маалыматыңыз өчүрүлдү. Кайра баштоо үчүн /start басыңыз.',
    shown: (s) => 'Сурамыңыз сайтка чыкты ✅\n\n' + s + '\n\nЫлайыктуу унаа чыкканда ушул жерге жөнөтөм.', site: 'Сайттан көрүү',
    edited: (s) => 'Сурамыңыз такталды:\n\n' + s + '\n\nТуура эмес болсо, «Өзгөртүү» басыңыз.',
    removed: (s) => 'Сурамыңыз өчүрүлдү:\n\n' + s + '\n\nЖаңысын калтыруу үчүн /start басыңыз.',
    found: 'Сиз издеген унаа чыкты 👇', write: 'WhatsApp\'ка жазуу', wa: 'Саламатсызбы! Бул унаа кызыктырат: ', error: 'Ката кетти. Бир аздан кийин кайра жазып көрүңүз.'
  },
  ru: {
    make: 'Какую машину ищете? Напишите марку.\n\nНапример: Honda Fit\n\nИли всё одним сообщением: Honda Fit, 2008, 1.5, 8000$, Бишкек',
    budget: 'Какой бюджет, до скольки? Например: 8000$ или 700000 сом',
    budgetBad: 'Не понял сумму. Напишите так: 8000$ или 700000 сом',
    year: 'С какого года выпуска? Выберите или напишите, например: 2008', yearAny: 'Любой год', yearL: 'Год', yearFrom: (y) => 'от ' + y,
    vol: 'Какой объём двигателя? Выберите или напишите, например: 1.5', volAny: 'Любой объём', volL: 'Объём', ev: 'Электро',
    city: 'В каком городе ищем?', any: 'Любой город', anyMake: 'Любая машина',
    done: (s) => 'Записал ✅\n\n' + s + '\n\nКогда появится подходящая машина, пришлю её сюда. Поиск действует 60 дней.\n\nЗаявка может появиться на сайте: только машина, бюджет и город, без имени и контактов.',
    upTo: 'до', cityL: 'Город', change: 'Изменить', stop: 'Остановить поиск',
    stopped: 'Поиск остановлен, ваши данные удалены. Чтобы начать заново, нажмите /start.',
    shown: (s) => 'Ваша заявка появилась на сайте ✅\n\n' + s + '\n\nКогда появится подходящая машина, пришлю её сюда.', site: 'Посмотреть на сайте',
    edited: (s) => 'Вашу заявку уточнили:\n\n' + s + '\n\nЕсли что-то неверно, нажмите «Изменить».',
    removed: (s) => 'Ваша заявка удалена:\n\n' + s + '\n\nЧтобы оставить новую, нажмите /start.',
    found: 'Появилась машина, которую вы ищете 👇', write: 'Написать в WhatsApp', wa: 'Здравствуйте! Интересует эта машина: ', error: 'Произошла ошибка. Попробуйте ещё раз чуть позже.'
  }
};

const send = (chat_id, text, rows) => tg('sendMessage', { chat_id, text, reply_markup: rows ? { inline_keyboard: rows } : undefined });
const btn = (text, callback_data) => ({ text, callback_data });
const volume = (v, t) => (v === 'e' ? t.ev : Number(v).toFixed(1));
const summary = (s, t, l) => {
  const make = M.ANY.test(s.make) ? t.anyMake : s.make;
  const sum = l === 'ky' ? M.money(s.budget) + ' ' + t.upTo : t.upTo + ' ' + M.money(s.budget);
  return make + ', ' + sum + '\n' + t.yearL + ': ' + (s.year ? t.yearFrom(s.year) : t.yearAny) + '\n' + t.volL + ': ' + (s.volume ? volume(s.volume, t) : t.volAny) + '\n' + t.cityL + ': ' + (s.city === 'any' ? t.any : M.cityName(s.city));
};

async function ask(chat, st, t, l) {
  if (!st.make) { await db.setState(chat, st); return send(chat, t.make); }
  if (!st.budget) { await db.setState(chat, st); return send(chat, t.budget); }
  // year и volume: undefined — ещё не спросили, null — любой
  if (st.year === undefined) {
    await db.setState(chat, st);
    return send(chat, t.year, [[2000, 2005, 2010].map((y) => btn(y + '+', 'year:' + y)), [2015, 2018, 2020].map((y) => btn(y + '+', 'year:' + y)), [btn(t.yearAny, 'year:0')]]);
  }
  if (st.volume === undefined) {
    await db.setState(chat, st);
    const v = (x) => btn(x, 'vol:' + x);
    return send(chat, t.vol, [['1.3', '1.5', '1.6', '1.8'].map(v), ['2.0', '2.5', '3.0', '3.5'].map(v), [btn(t.ev, 'vol:e'), btn(t.volAny, 'vol:0')]]);
  }
  if (!st.city) {
    await db.setState(chat, st);
    const rows = [];
    for (let i = 0; i < M.CITIES.length; i += 2) rows.push(M.CITIES.slice(i, i + 2).map((c) => btn(c.name, 'city:' + c.id)));
    return send(chat, t.city, [...rows, [btn(t.any, 'city:any')]]);
  }
  const seek = { make: st.make, budget: st.budget, year: st.year, volume: st.volume, city: st.city, lang: l, ts: Date.now() };
  await db.setSeek(chat, seek);
  await db.clearState(chat);
  await send(chat, t.done(summary(st, t, l)), [[btn(t.change, 'again'), btn(t.stop, 'stop')]]);
  // Администратор решает, показывать ли заявку на сайте
  const key = chat + ':' + seek.ts;
  await Promise.all(admins().map((a) => send(a, 'Новый покупатель ищет:\n' + summary(seek, T.ru, 'ru') + '\n\nПоказать на сайте?', [[btn('✅ Показать', 'show:' + key), btn('Не показывать', 'skip')], [btn('✏️ Изменить', 'card:' + key), btn('🗑 Удалить', 'del:' + key)]]).catch(() => {})));
}

async function activeSeeks() {
  const all = await db.allSeeks(), now = Date.now();
  const old = all.filter((s) => now - s.ts > LIVES);
  await Promise.all(old.map((s) => db.delSeek(s.id)));
  return all.filter((s) => now - s.ts <= LIVES);
}

/* ---------- для администратора ---------- */
const HELP = 'Вы администратор.\n\nНовая машина: пришлите фото (можно несколько) с подписью, например:\nHonda Fit, 2008, 1.5, 7500$, Бишкек\n\nЕсли чего-то не хватает, бот спросит.\n\n/find Honda Fit — сколько людей ищут такую машину\n/buyers — все заявки: открыть, изменить, показать на сайте, удалить\n/start — посмотреть бота как покупатель';

async function newCar(msg) {
  const chat = msg.chat.id, file = msg.photo[msg.photo.length - 1].file_id;
  if (msg.media_group_id) await db.addPhoto(msg.media_group_id, file);
  if (!msg.caption) return msg.media_group_id ? null : send(chat, 'Добавьте к фото подпись: Honda Fit, 2008, 1.5, 7500$, Бишкек');
  return checkCar(chat, { id: String(msg.message_id), text: msg.caption, file, group: msg.media_group_id || null });
}

// Проверяет подпись. Если чего-то нет, просит дописать текстом: фото второй раз слать не нужно
async function checkCar(chat, draft) {
  const price = M.findPrice(draft.text), year = M.findYear(draft.text), vol = M.findVolume(draft.text);
  const miss = [!year && 'год', !vol && 'объём', !price && 'цену'].filter(Boolean);
  if (miss.length) {
    await db.setState(chat, { draft });
    return send(chat, 'Уточните ' + miss.join(', ') + '. Напишите одним сообщением, например: ' + [!year && '2008', !vol && '1.5 (или электро)', !price && '7500$'].filter(Boolean).join(', '));
  }
  await db.clearState(chat);
  const { id, ...rest } = draft;
  const car = { ...rest, price, year, volume: vol, city: M.findCity(draft.text) };
  const n = (await activeSeeks()).filter((s) => M.fits(s, car, rate())).length;
  await db.saveCar(id, car);
  const info = 'Год: ' + year + '\nОбъём: ' + volume(vol, T.ru) + '\nЦена: ' + M.money(price) + '\nГород: ' + (car.city ? M.cityName(car.city) : 'не узнал, пришлю только тем, кому подходит любой город');
  if (!n) return send(chat, info + '\n\nПока никто не ищет такую машину.');
  return send(chat, info + '\n\nПодходит покупателям: ' + n + '. Отправить им?', [[btn('Отправить', 'send:' + id), btn('Не отправлять', 'skip')]]);
}

async function deliver(seek, car, photos) {
  const t = T[seek.lang] || T.ky;
  const title = car.text.split('\n')[0].slice(0, 120);
  const keyboard = { inline_keyboard: [[{ text: t.write, url: 'https://wa.me/' + WHATSAPP + '?text=' + encodeURIComponent(t.wa + title) }]] };
  let r;
  if (photos.length > 1) {
    r = await tg('sendMediaGroup', { chat_id: seek.id, media: photos.map((media, i) => ({ type: 'photo', media, caption: i ? undefined : car.text })) });
    if (r.ok) await tg('sendMessage', { chat_id: seek.id, text: t.found.replace('👇', '👆'), reply_markup: keyboard });
  } else {
    r = await tg('sendPhoto', { chat_id: seek.id, photo: car.file, caption: (t.found + '\n\n' + car.text).slice(0, 1024), reply_markup: keyboard });
  }
  if (!r.ok && r.error_code === 403) await db.delSeek(seek.id); // покупатель заблокировал бота
  return r.ok;
}

async function sendCar(chat, id) {
  const car = await db.getCar(id);
  if (!car) return send(chat, 'Эта машина уже устарела. Пришлите её ещё раз.');
  if (!(await db.claim(id))) return send(chat, 'Эта машина уже отправлена.');
  const list = (await activeSeeks()).filter((s) => M.fits(s, car, rate()));
  const photos = car.group ? await db.photos(car.group) : [car.file];
  let ok = 0;
  for (let i = 0; i < list.length; i += 10) { // Telegram разрешает около 30 сообщений в секунду
    if (i) await new Promise((r) => setTimeout(r, 1000));
    ok += (await Promise.all(list.slice(i, i + 10).map((s) => deliver(s, car, photos).catch(() => false)))).filter(Boolean).length;
  }
  return send(chat, 'Готово. Получили: ' + ok + ' из ' + list.length + '.');
}

/* Список заявок и карточка заявки */
const PAGE = 8;
const brief = (s) => (s.shown ? '✅ ' : '▫️ ') + [s.make, 'до ' + M.money(s.budget), s.year && s.year + '+', s.volume && volume(s.volume, T.ru), s.city === 'any' ? null : M.cityName(s.city)].filter(Boolean).join(', ');
const row = (s) => [btn(brief(s), 'card:' + s.id + ':' + s.ts)];

// Меняет то же сообщение, чтобы не засорять чат; если не вышло — присылает новое
async function put(chat, msg, text, rows) {
  if (msg) {
    const r = await tg('editMessageText', { chat_id: chat, message_id: msg, text, reply_markup: { inline_keyboard: rows || [] } });
    if (r.ok || /not modified/.test(r.description || '')) return;
  }
  return send(chat, text, rows);
}
async function showList(chat, page, msg) {
  const all = (await activeSeeks()).sort((a, b) => !!a.shown - !!b.shown || b.ts - a.ts); // сначала те, что ждут решения
  if (!all.length) return put(chat, msg, 'Заявок пока нет.');
  const last = Math.ceil(all.length / PAGE) - 1, p = Math.min(Math.max(page, 0), last);
  const nav = [p > 0 && btn('← Назад', 'list:' + (p - 1)), p < last && btn('Дальше →', 'list:' + (p + 1))].filter(Boolean);
  return put(chat, msg, 'Заявок: ' + all.length + ', на сайте: ' + all.filter((s) => s.shown).length + '\n✅ на сайте, ▫️ не на сайте\n\nНажмите на заявку, чтобы открыть.', [...all.slice(p * PAGE, p * PAGE + PAGE).map(row), nav].filter((r) => r.length));
}
async function showCard(chat, s, msg, note) {
  const key = s.id + ':' + s.ts, f = (name, field) => btn('✏️ ' + name, 'edit:' + field + ':' + key);
  const text = (note ? note + '\n\n' : '') + summary(s, T.ru, 'ru') + '\n\n' + (s.shown ? '✅ На сайте' : '▫️ Не на сайте') + (s.dirty ? '\nПокупатель ещё не знает об изменениях.' : '');
  return put(chat, msg, text, [
    [s.shown ? btn('Убрать с сайта', 'hide:' + key) : btn('✅ Показать на сайте', 'show:' + key)],
    ...(s.dirty ? [[btn('Сообщить покупателю', 'tell:' + key)]] : []),
    [f('Марка', 'make'), f('Бюджет', 'budget')],
    [f('Год', 'year'), f('Объём', 'volume'), f('Город', 'city')],
    [btn('🗑 Удалить', 'del:' + key), btn('← Все заявки', 'list:0')]
  ]);
}
// Сообщение покупателю. false — он заблокировал бота, такая заявка больше не нужна
async function tell(s, kind) {
  const l = T[s.lang] ? s.lang : 'ky', t = T[l], host = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  const rows = kind === 'removed' ? undefined : [
    ...(kind === 'shown' && host ? [[{ text: t.site, url: 'https://' + host + '/cars' }]] : []),
    [btn(t.change, 'again'), btn(t.stop, 'stop')]
  ];
  const r = await send(s.id, t[kind](summary(s, t, l)), rows);
  if (r.ok || r.error_code !== 403) return true;
  await db.delSeek(s.id);
  return false;
}
const GONE = 'Покупатель заблокировал бота, заявка удалена.';

const ASK = { make: 'Напишите новую марку и модель, например: Honda Fit', budget: 'Напишите новый бюджет, например: 8000$ или 700000 сом', year: 'С какого года? Выберите или напишите, например: 2008', volume: 'Какой объём? Выберите или напишите, например: 1.5', city: 'Какой город? Выберите или напишите' };
function choices(field, key) {
  const b = (name, v) => btn(name, 'set:' + field + ':' + v + ':' + key), rows = [];
  if (field === 'year') rows.push([2000, 2005, 2010].map((y) => b(y + '+', y)), [2015, 2018, 2020].map((y) => b(y + '+', y)), [b('Любой год', 0)]);
  if (field === 'volume') rows.push(['1.3', '1.5', '1.6', '1.8'].map((v) => b(v, v)), ['2.0', '2.5', '3.0', '3.5'].map((v) => b(v, v)), [b('Электро', 'e'), b('Любой объём', 0)]);
  if (field === 'city') { for (let i = 0; i < M.CITIES.length; i += 2) rows.push(M.CITIES.slice(i, i + 2).map((c) => b(c.name, c.id))); rows.push([b('Любой город', 'any')]); }
  return [...rows, [btn('Отмена', 'card:' + key)]];
}
// undefined — не поняли, что написано
function readField(field, text) {
  if (field === 'make') return (parseFirst(text.replace(/[,;\n]/g, ' ')) || {}).make;
  if (field === 'budget') return M.findBudget(text) || undefined;
  if (field === 'city') return M.ANY.test(text) ? 'any' : M.findCity(text) || text.toLowerCase().slice(0, 40);
  if (M.ANY.test(text)) return null;
  return (field === 'year' ? M.findYear(text) : M.findVolume(text) || (/^[1-8]$/.test(text) ? +text : null)) || undefined;
}
async function change(chat, s, field, value, msg) {
  await db.clearState(chat);
  const next = { ...s, [field]: value, dirty: true }, { id, ...data } = next;
  await db.setSeek(id, data);
  return showCard(chat, next, msg, 'Изменено.');
}

// Кнопки карточки. ts в кнопке: если покупатель успел изменить заявку, старая кнопка её не тронет
async function cardButton(chat, d, msg) {
  if (d.startsWith('list:')) { await db.clearState(chat); return showList(chat, +d.slice(5) || 0, msg); }
  const p = d.split(':'), ts = p.pop(), id = p.pop(), [act, field, value] = p;
  const raw = await db.getSeek(id);
  if (!raw) return put(chat, msg, 'Этой заявки уже нет.', [[btn('← Все заявки', 'list:0')]]);
  const s = { id, ...raw };
  if (String(s.ts) !== ts) return showCard(chat, s, msg, 'Покупатель уже изменил заявку. Вот новая:');
  const save = (x) => { const { id: _, ...data } = x; return db.setSeek(id, data); };
  if (act !== 'edit') await db.clearState(chat);

  if (act === 'card') return showCard(chat, s, msg);
  if (act === 'edit' && ASK[field]) {
    await db.setState(chat, { edit: { id, ts: s.ts, field } });
    return put(chat, msg, summary(s, T.ru, 'ru') + '\n\n' + ASK[field], choices(field, id + ':' + ts));
  }
  if (act === 'set') return change(chat, s, field, field === 'city' ? value : value === 'e' ? 'e' : +value || null, msg);
  if (act === 'show' || act === 'tell') {
    const next = { ...s, shown: act === 'show' || s.shown, dirty: false };
    await save(next);
    if (!(await tell(next, act === 'show' ? 'shown' : 'edited'))) return put(chat, msg, GONE, [[btn('← Все заявки', 'list:0')]]);
    return showCard(chat, next, msg, act === 'show' ? 'Готово: на сайте появится примерно через минуту, покупателю сообщил.' : 'Покупателю сообщил.');
  }
  if (act === 'hide') { const next = { ...s, shown: false }; await save(next); return showCard(chat, next, msg, 'Убрал с сайта. Поиск машины для покупателя продолжается.'); }
  if (act === 'del') return put(chat, msg, summary(s, T.ru, 'ru') + '\n\nУдалить заявку совсем? Покупателю придёт сообщение об этом.', [[btn('Да, удалить', 'delyes:' + id + ':' + ts), btn('Отмена', 'card:' + id + ':' + ts)]]);
  if (act === 'delyes') {
    await db.delSeek(id);
    await tell(s, 'removed');
    return put(chat, msg, 'Заявка удалена:\n' + summary(s, T.ru, 'ru'), [[btn('← Все заявки', 'list:0')]]);
  }
}

async function adminText(chat, text) {
  const st = await db.getState(chat);
  if (st && st.edit) await db.clearState(chat); // команда отменяет начатое изменение
  if (text.startsWith('/find')) {
    const q = text.replace(/^\/find\S*\s*/, '');
    if (!q) return send(chat, 'Напишите марку: /find Honda Fit');
    const hit = (await activeSeeks()).filter((s) => !M.ANY.test(s.make) && (M.makeFits(s.make, q) || M.makeFits(q, s.make)));
    return send(chat, hit.length ? q + ' — ищут: ' + hit.length : q + ': пока никто не ищет.', hit.slice(0, 20).map(row));
  }
  if (text.startsWith('/buyers')) return showList(chat, 0);
  if (text.startsWith('/admin')) return send(chat, HELP);
  return false;
}

/* ---------- входящие сообщения ---------- */
const chooseLang = (chat) => send(chat, 'Тилди тандаңыз / Выберите язык', [[btn('Кыргызча', 'lang:ky'), btn('Русский', 'lang:ru')]]);

async function onMessage(msg) {
  const chat = msg.chat.id;
  if (msg.chat.type !== 'private') return;
  const text = (msg.text || '').trim();
  if (text === '/id') return send(chat, String(msg.from.id));
  if (isAdmin(msg.from.id)) {
    if (msg.photo) return newCar(msg);
    if (text.startsWith('/') && (await adminText(chat, text)) !== false) return;
    if (text && !text.startsWith('/')) {
      const { draft, edit } = (await db.getState(chat)) || {};
      if (edit) {
        const raw = await db.getSeek(edit.id);
        if (!raw || raw.ts !== edit.ts) { await db.clearState(chat); return raw ? showCard(chat, { id: edit.id, ...raw }, null, 'Покупатель уже изменил заявку. Вот новая:') : send(chat, 'Этой заявки уже нет.'); }
        const value = readField(edit.field, text);
        if (value === undefined) return send(chat, 'Не понял. ' + ASK[edit.field], choices(edit.field, edit.id + ':' + edit.ts));
        return change(chat, { id: edit.id, ...raw }, edit.field, value);
      }
      if (draft) return checkCar(chat, { ...draft, text: draft.text + ', ' + text });
    }
  }
  if (text.startsWith('/stop')) { const l = (await db.getLang(chat)) || 'ky'; await db.forget(chat); return send(chat, T[l].stopped); }
  const ready = text.startsWith('/start ') && fromSite(text.slice(7));
  if (ready) { await db.setLang(chat, ready.lang); return ask(chat, ready.seek, T[ready.lang], ready.lang); }
  if (text.startsWith('/start')) { await chooseLang(chat); return isAdmin(msg.from.id) ? send(chat, HELP) : null; }
  const l = await db.getLang(chat);
  if (!l) return chooseLang(chat);
  const t = T[l], st = (await db.getState(chat)) || {};
  if (!text || text.startsWith('/')) return ask(chat, st, t, l);

  if (!st.make) {
    const p = parseFirst(text);
    if (!p) return send(chat, t.make);
    return ask(chat, p, t, l);
  }
  if (!st.budget) {
    const b = M.findBudget(text);
    if (!b) return send(chat, t.budgetBad);
    return ask(chat, { ...st, budget: b }, t, l);
  }
  if (st.year === undefined) {
    const y = M.findYear(text);
    return !y && !M.ANY.test(text) ? ask(chat, st, t, l) : ask(chat, { ...st, year: y }, t, l);
  }
  if (st.volume === undefined) {
    const v = M.findVolume(text) || (/^[1-8]$/.test(text) ? +text : null);
    return !v && !M.ANY.test(text) ? ask(chat, st, t, l) : ask(chat, { ...st, volume: v }, t, l);
  }
  return ask(chat, { ...st, city: M.ANY.test(text) ? 'any' : M.findCity(text) || text.toLowerCase().slice(0, 40) }, t, l);
}
// Заявка, заполненная на странице /cars: язык|марка|сумма|город|год|объём.
// Telegram пропускает только 64 символа, поэтому русская буква занимает один байт, а город — это номер
const EXTRA = 'ёңөү';
const unpack = (code) => [...Buffer.from(code, 'base64url')].map((b) => (b < 128 ? String.fromCharCode(b) : b < 192 ? String.fromCharCode(b - 128 + 0x410) : EXTRA[b - 192] || '')).join('');
function fromSite(code) {
  const [lk, make, sum, cityNo, yr, vl] = unpack(code.trim()).split('|');
  const lang = { k: 'ky', r: 'ru' }[lk], m = /^(\d{1,9})([$s])$/.exec(sum || '');
  if (!lang || !m || !+m[1] || !/^\d{1,2}$/.test(cityNo) || !/^(\d{4})?$/.test(yr) || !/^(e|\d\d)?$/.test(vl)) return null;
  const city = +cityNo ? (M.CITIES[cityNo - 1] || {}).id : 'any';
  if (!city) return null;
  const p = parseFirst(make.replace(/[,;\n]/g, ' '));
  return p && { lang, seek: { make: p.make, budget: { amount: +m[1], cur: m[2] === '$' ? 'USD' : 'KGS' }, city, year: +yr || null, volume: vl === 'e' ? 'e' : vl / 10 || null } };
}
function parseFirst(text) {
  const p = M.parseSeek(text);
  if (!p.make || !(M.ANY.test(p.make) || M.tokens(p.make).length)) return null;
  p.make = p.make.slice(0, 60);
  return p;
}

async function onButton(q) {
  const chat = q.message.chat.id, d = q.data || '';
  await tg('answerCallbackQuery', { callback_query_id: q.id });
  if (/^(card|list|edit|set|show|hide|tell|del|delyes):/.test(d)) return isAdmin(q.from.id) ? cardButton(chat, d, q.message.message_id) : undefined;
  if (d.startsWith('send:') || d === 'skip') {
    if (!isAdmin(q.from.id)) return;
    await tg('editMessageReplyMarkup', { chat_id: chat, message_id: q.message.message_id });
    if (d === 'skip') return send(chat, 'Хорошо, пропускаю.');
    return sendCar(chat, d.slice(5));
  }
  if (d === 'lang:ky' || d === 'lang:ru') {
    const l = d.slice(5);
    await db.setLang(chat, l);
    return ask(chat, {}, T[l], l);
  }
  const l = (await db.getLang(chat)) || 'ky', t = T[l];
  if (d === 'again') return ask(chat, {}, t, l);
  if (d === 'stop') { await db.forget(chat); return send(chat, t.stopped); }
  if (/^(year|vol):/.test(d)) {
    const st = (await db.getState(chat)) || {}, [k, v] = d.split(':');
    if (st.make && st.budget && k === 'year') st.year = +v || null;
    if (st.make && st.budget && k === 'vol') st.volume = v === 'e' ? 'e' : +v || null;
    return ask(chat, st, t, l);
  }
  if (d.startsWith('city:')) {
    const st = (await db.getState(chat)) || {};
    if (!st.make || !st.budget) return ask(chat, st, t, l); // старая кнопка
    return ask(chat, { ...st, city: d.slice(5) }, t, l);
  }
}

module.exports = async function handle(update) {
  try {
    if (update.message) await onMessage(update.message);
    else if (update.callback_query) await onButton(update.callback_query);
  } catch (e) {
    console.error(e);
    const chat = (update.message || (update.callback_query || {}).message || {}).chat;
    if (chat && chat.type === 'private') await send(chat.id, T.ky.error + '\n' + T.ru.error).catch(() => {});
  }
};
module.exports.activeSeeks = activeSeeks;
