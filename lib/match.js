// Разбор текста (марка, цена, город) и подбор покупателей под машину
const ALIAS = {
  'хонда': 'honda', 'фит': 'fit', 'степвагон': 'stepwgn', 'степ': 'stepwgn', 'stepwagon': 'stepwgn', 'одиссей': 'odyssey', 'аккорд': 'accord', 'цивик': 'civic', 'срв': 'crv',
  'тойота': 'toyota', 'тоёта': 'toyota', 'камри': 'camry', 'королла': 'corolla', 'прадо': 'prado', 'крузер': 'cruiser', 'ленд': 'land', 'рав': 'rav', 'рав4': 'rav4', 'приус': 'prius', 'виш': 'wish', 'ист': 'ist', 'эстима': 'estima', 'альфард': 'alphard', 'авенсис': 'avensis', 'хайлендер': 'highlander', 'секвойя': 'sequoia', 'ярис': 'yaris',
  'лексус': 'lexus', 'мерседес': 'mercedes', 'мерс': 'mercedes', 'merc': 'mercedes', 'mers': 'mercedes', 'спринтер': 'sprinter', 'бмв': 'bmw', 'ауди': 'audi',
  'фольксваген': 'volkswagen', 'вольксваген': 'volkswagen', 'vw': 'volkswagen', 'гольф': 'golf', 'пассат': 'passat', 'джетта': 'jetta', 'туарег': 'touareg',
  'субару': 'subaru', 'форестер': 'forester', 'аутбек': 'outback', 'аутбэк': 'outback', 'легаси': 'legacy', 'импреза': 'impreza',
  'ниссан': 'nissan', 'мазда': 'mazda', 'демио': 'demio', 'митсубиси': 'mitsubishi', 'мицубиси': 'mitsubishi', 'паджеро': 'pajero', 'аутлендер': 'outlander',
  'хендай': 'hyundai', 'хёндай': 'hyundai', 'хундай': 'hyundai', 'хюндай': 'hyundai', 'соната': 'sonata', 'солярис': 'solaris', 'элантра': 'elantra', 'акцент': 'accent', 'туссан': 'tucson', 'портер': 'porter', 'старекс': 'starex',
  'киа': 'kia', 'спортейдж': 'sportage', 'соренто': 'sorento', 'рио': 'rio', 'морнинг': 'morning', 'к5': 'k5',
  'дэу': 'daewoo', 'деу': 'daewoo', 'матиз': 'matiz', 'нексия': 'nexia', 'тико': 'tico', 'шевроле': 'chevrolet', 'спарк': 'spark', 'кобальт': 'cobalt', 'опель': 'opel', 'астра': 'astra', 'вектра': 'vectra', 'форд': 'ford', 'транзит': 'transit', 'рено': 'renault', 'шкода': 'skoda', 'октавия': 'octavia',
  'лада': 'lada', 'ваз': 'lada', 'vaz': 'lada', 'нива': 'niva', 'приора': 'priora', 'жигули': 'lada', 'волга': 'volga', 'газель': 'gazelle', 'gazel': 'gazelle', 'бид': 'byd', 'джили': 'geely', 'чери': 'chery', 'чанган': 'changan', 'зикр': 'zeekr'
};
const TR = { а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'e', ж: 'j', з: 'z', и: 'i', й: 'i', к: 'k', л: 'l', м: 'm', н: 'n', ң: 'n', о: 'o', ө: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ү: 'u', ф: 'f', х: 'h', ц: 'c', ч: 'ch', ш: 'sh', щ: 'sh', ъ: '', ы: 'y', ь: '', э: 'e', ю: 'u', я: 'ya' };
const STOP = new Set(['benz', 'и', 'же', 'или', 'до', 'за', 'ищу', 'нужен', 'нужна', 'керек', 'издейм', 'год', 'года', 'жыл']);

const VOL = /(?<![\d.,])(\d)[.,](\d)(?!\d|[.,]\d|\s*(?:млн|мил|миң|тыс|\$|usd|дол|сом|k|к(?![а-я])))/gi;
const MONEY_AFTER = '(?!\\s*(?:\\$|usd|дол|сом|kgs|тыс|миң|млн|k))';

// Год выпуска
function findYear(s) {
  const m = String(s || '').match(new RegExp('(?<![\\d$.,])(19[6-9]\\d|20[0-4]\\d)(?!\\d)' + MONEY_AFTER, 'i'));
  return m && +m[1] <= new Date().getFullYear() + 1 ? +m[1] : null;
}
// Объём двигателя в литрах, 'e' — электромобиль
function findVolume(s) {
  const t = String(s || '').toLowerCase();
  if (/электр|electric|\bev\b/.test(t)) return 'e';
  for (const m of t.matchAll(VOL)) { const v = +(m[1] + '.' + m[2]); if (v >= 0.6 && v <= 8.5) return v; }
  let m = t.match(/(?<![\d.,])(\d{3,4})\s*(?:куб|см|cc)/);
  if (m) return Math.round(m[1] / 100) / 10;
  m = t.match(/(?<![\d.,])([1-8])\s*(?:л|l|литр[а-я]*)(?![a-zа-яё])/);
  return m ? +m[1] : null;
}

const words = (s) => String(s || '').toLowerCase().split(/[^a-zа-яёңөү0-9]+/).filter(Boolean);

function tokens(s) {
  return words(String(s || '').replace(/\bcr-v\b/gi, 'crv').replace(VOL, ' ')) // объём сравниваем отдельно
    .filter((w) => !STOP.has(w) && !/^(19|20)\d\d$/.test(w)) // год не участвует в подборе
    .map((w) => ALIAS[w] || w.replace(/[а-яёңөү]/g, (c) => TR[c]))
    .filter(Boolean);
}

const CITIES = [
  { id: 'bishkek', name: 'Бишкек', re: /^бишкек|^bishkek/ },
  { id: 'osh', name: 'Ош', re: /^ош$|^ошто|^оше$|^osh$/ },
  { id: 'jalalabad', name: 'Жалал-Абад', re: /^д?жалал|^jalal/ },
  { id: 'karakol', name: 'Каракол', re: /^каракол|^karakol/ },
  { id: 'tokmok', name: 'Токмок', re: /^токм[оа]к|^tokm[oa]k/ },
  { id: 'karabalta', name: 'Кара-Балта', re: /^карабалт/ },
  { id: 'naryn', name: 'Нарын', re: /^нарын|^naryn/ },
  { id: 'talas', name: 'Талас', re: /^талас|^talas/ },
  { id: 'batken', name: 'Баткен', re: /^баткен|^batken/ },
  { id: 'balykchy', name: 'Балыкчы', re: /^балыкч/ }
];
const ANY = /^(люб\S*|все|всё|баары|баардык|кайсы|айырмасы|неважно|any)/i;

function findCity(s) {
  const w = words(String(s || '').toLowerCase().replace(/кара[\s-]+балт/g, 'карабалт'));
  const c = CITIES.find((c) => w.some((x) => c.re.test(x)));
  return c ? c.id : null;
}
const cityName = (id) => (CITIES.find((c) => c.id === id) || { name: id }).name;

const NUM = '(\\d{1,3}(?:[ .,\\u00a0]\\d{3})+(?!\\d)|\\d+(?:[.,]\\d{1,2})?)';
const MULT = '(млн|миллион[а-я]*|миң|тыс[а-я]*|k|к)?\\.?';
function toNumber(n, m) {
  const v = /^\d{1,3}([ .,\u00a0]\d{3})+$/.test(n) ? +n.replace(/\D/g, '') : +n.replace(',', '.');
  return Math.round(v * (!m ? 1 : /^(млн|милл)/.test(m) ? 1e6 : 1e3));
}
function findPrice(text) {
  const s = String(text || '').toLowerCase();
  let m = s.match(new RegExp('\\$\\s*' + NUM + '\\s*' + MULT));
  if (m) return { amount: toNumber(m[1], m[2]), cur: 'USD' };
  m = s.match(new RegExp('(?<![\\d.,])' + NUM + '\\s*' + MULT + '\\s*(\\$|usd|долл|дол\\b|сом|kgs|с(?![a-zа-яёңөү])|c(?![a-zа-яёңөү]))'));
  if (m) return { amount: toNumber(m[1], m[2]), cur: /^(\$|usd|дол)/.test(m[3]) ? 'USD' : 'KGS' };
  // Без валюты: только отдельное число между запятыми. Маленькое — доллары, большое — сомы
  for (const part of s.split(/,\s+|\n|;/)) {
    const p = part.trim().match(new RegExp('^(?:до|чейин)?\\s*' + NUM + '\\s*' + MULT + '\\s*(?:чейин)?$'));
    if (!p || /^0/.test(p[1]) || p[1].replace(/\D/g, '').length > 8) continue; // похоже на телефон
    const amount = toNumber(p[1], p[2]);
    if (amount < 300 || (!p[2] && /^(19|20)\d\d$/.test(p[1]))) continue; // похоже на год
    return { amount, cur: amount >= 60000 ? 'KGS' : 'USD' };
  }
  return null;
}
// Бюджет спрашиваем отдельно, поэтому «2000» здесь — это деньги, а не год
function findBudget(text) {
  const p = findPrice(text);
  if (p) return p;
  const n = String(text || '').trim();
  return /^\d{3,4}$/.test(n) && +n >= 300 ? { amount: +n, cur: 'USD' } : null;
}
const money = (p) => String(p.amount).replace(/\B(?=(\d{3})+$)/g, ' ') + (p.cur === 'USD' ? ' $' : ' сом');

function parseSeek(text) {
  const parts = String(text || '').split(/,\s+|,(?=\D)|\n|;/).map((p) => p.trim()).filter(Boolean);
  const out = { make: null, budget: null, city: null };
  const take = (p) => {
    const y = findYear(p), v = findVolume(p);
    if (y) out.year = y;
    if (v) out.volume = v;
    return y || v;
  };
  parts.forEach((p, i) => {
    if (i === 0) {
      take(p);
      out.make = p.replace(VOL, ' ').replace(/(?<!\d)(19|20)\d\d(?!\d)/, ' ').replace(/\s+/g, ' ').trim();
      return;
    }
    if (!findPrice(p) && take(p)) return;
    const price = out.budget ? null : findBudget(p);
    if (price) out.budget = price;
    else if (!out.city) out.city = ANY.test(p) ? 'any' : findCity(p) || p.toLowerCase().slice(0, 40);
  });
  return out;
}

function near(a, b) { // одна опечатка в длинном слове
  if (a === b) return true;
  if (Math.min(a.length, b.length) < 5 || Math.abs(a.length - b.length) > 1 || /\d/.test(a + b)) return false;
  let i = 0; while (i < a.length && a[i] === b[i]) i++;
  let x = a.length - 1, y = b.length - 1; while (x >= i && y >= i && a[x] === b[y]) { x--; y--; }
  return x - i + 1 <= 1 && y - i + 1 <= 1;
}
const makeFits = (make, text) => {
  if (ANY.test(make)) return true;
  const have = tokens(text), want = tokens(make);
  return want.length > 0 && want.every((w) => have.some((h) => near(w, h)));
};
const usd = (p, rate) => (p.cur === 'USD' ? p.amount : p.amount / rate);

function fits(seek, car, rate) {
  const cityOk = seek.city === 'any' || (car.city ? seek.city === car.city : false) || (!CITIES.some((c) => c.id === seek.city) && car.text.toLowerCase().includes(seek.city));
  const yearOk = !seek.year || (car.year || 0) >= seek.year;
  const volOk = !seek.volume || (seek.volume === 'e' || car.volume === 'e' ? seek.volume === car.volume : Math.abs((car.volume || 0) - seek.volume) < 0.11); // ±0.1 л
  return cityOk && yearOk && volOk && usd(car.price, rate) <= usd(seek.budget, rate) * 1.001 && makeFits(seek.make, car.text);
}

module.exports = { findYear, findVolume, CITIES, ANY, tokens, findCity, cityName, findPrice, findBudget, money, parseSeek, makeFits, fits };
