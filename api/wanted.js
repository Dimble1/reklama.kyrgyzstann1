// Список «какие машины ищут» для сайта: только одобренные заявки, без имён и контактов
const { activeSeeks } = require('../lib/bot');
const M = require('../lib/match');
module.exports = async (req, res) => {
  try {
    const list = (await activeSeeks()).filter((s) => s.shown).sort((a, b) => b.ts - a.ts).slice(0, 30)
      .map((s) => ({ make: M.ANY.test(s.make) ? null : s.make, budget: M.money(s.budget), year: s.year || null, volume: s.volume ? (s.volume === 'e' ? 'e' : Number(s.volume).toFixed(1)) : null, city: s.city === 'any' ? null : M.cityName(s.city) }));
    res.setHeader('Cache-Control', 's-maxage=60');
    res.status(200).json(list);
  } catch (e) {
    console.error(e);
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).json([]);
  }
};
