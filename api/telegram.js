// Сюда Telegram присылает сообщения бота
const handle = require('../lib/bot');
const { secret } = require('../lib/telegram');
module.exports = async (req, res) => {
  if (!process.env.TELEGRAM_BOT_TOKEN || req.headers['x-telegram-bot-api-secret-token'] !== secret()) return res.status(403).end();
  await handle(req.body || {});
  res.status(200).end();
};
module.exports.config = { maxDuration: 60 };
