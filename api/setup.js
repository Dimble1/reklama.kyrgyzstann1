// Откройте /api/setup один раз после публикации: подключает бота к сайту
const { tg, secret } = require('../lib/telegram');
const db = require('../lib/store');
// Если адрес сайта сменили, старый перенаправляет на новый, а Telegram по перенаправлениям не ходит.
// Поэтому узнаём конечный адрес сами
async function finalHost(host) {
  for (let i = 0; i < 3; i++) {
    const r = await fetch('https://' + host + '/api/bot', { redirect: 'manual' });
    const to = r.status >= 300 && r.status < 400 && r.headers.get('location');
    if (!to) break;
    host = new URL(to, 'https://' + host).host;
  }
  return host;
}

module.exports = async (req, res) => {
  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  const miss = [];
  if (!process.env.TELEGRAM_BOT_TOKEN) miss.push('TELEGRAM_BOT_TOKEN');
  if (!process.env.ADMIN_IDS) miss.push('ADMIN_IDS (ваш номер покажет команда /id в боте)');
  if (!db.connected()) {
    const other = Object.keys(process.env).some((k) => k.endsWith('REDIS_URL') || k.endsWith('KV_URL'));
    miss.push(other ? 'база подключена, но другого типа: нужна Upstash Redis' : 'база данных (Vercel → Storage → Upstash Redis)');
  } else if (!(await db.ping().catch(() => false))) miss.push('база подключена, но не отвечает');
  const host = process.env.VERCEL_PROJECT_PRODUCTION_URL; // не из запроса: иначе бота можно увести на чужой адрес
  if (!process.env.TELEGRAM_BOT_TOKEN || !host) return res.status(500).send('Не хватает: ' + (miss.join('; ') || 'VERCEL_PROJECT_PRODUCTION_URL'));
  const address = await finalHost(host).catch(() => host);
  const hook = await tg('setWebhook', { url: 'https://' + address + '/api/telegram', secret_token: secret(), allowed_updates: ['message', 'callback_query'] });
  await tg('setMyCommands', { commands: [{ command: 'start', description: 'Унаа издөө / Искать машину' }, { command: 'stop', description: 'Токтотуу / Остановить' }] });
  // У администратора в меню бота свои команды
  for (const id of (process.env.ADMIN_IDS || '').split(/[\s,]+/).filter(Boolean)) {
    await tg('setMyCommands', { scope: { type: 'chat', chat_id: id }, commands: [
      { command: 'buyers', description: 'Все заявки: изменить, показать, удалить' }, { command: 'find', description: 'Кто ищет: /find Honda Fit' },
      { command: 'admin', description: 'Подсказка' }, { command: 'start', description: 'Бот глазами покупателя' }] });
  }
  res.status(hook.ok ? 200 : 500).send((hook.ok ? 'Бот подключён: ' + address : 'Ошибка: ' + hook.description) + (miss.length ? '\nЕщё не хватает: ' + miss.join('; ') : ''));
};
