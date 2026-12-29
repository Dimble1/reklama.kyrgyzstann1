// Имя бота для кнопки на сайте. Пока бот не настроен, блок на сайте скрыт
const { tg } = require('../lib/telegram');
const db = require('../lib/store');
module.exports = async (req, res) => {
  const ready = process.env.TELEGRAM_BOT_TOKEN && process.env.ADMIN_IDS && db.connected();
  const me = ready ? await tg('getMe').catch(() => ({})) : {};
  res.setHeader('Cache-Control', me.ok ? 's-maxage=3600' : 'no-store');
  res.status(200).json({ username: me.ok ? me.result.username : null });
};
