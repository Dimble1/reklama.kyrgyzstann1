const crypto = require('crypto');
async function tg(method, body) {
  const r = await fetch('https://api.telegram.org/bot' + process.env.TELEGRAM_BOT_TOKEN + '/' + method, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {})
  });
  return r.json();
}
// По этому ключу проверяем, что запрос пришёл от Telegram
const secret = () => crypto.createHash('sha256').update('webhook:' + process.env.TELEGRAM_BOT_TOKEN).digest('hex');
module.exports = { tg, secret };
