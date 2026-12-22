import './build.mjs';
import { Miniflare } from 'miniflare';
const arg = (x, def) => (process.argv.includes(x) ? process.argv[process.argv.indexOf(x) + 1] : def);
const preview = new Miniflare({
  modules: true,
  scriptPath: 'dist/worker.js',
  host: arg('--host', '127.0.0.1'),
  port: Number(arg('--port', '4173')),
  compatibilityDate: '2026-05-15',
  assets: { directory: 'dist/client', routerConfig: { has_user_worker: true } },
  durableObjects: { ROOMS: { className: 'BeatRoom', useSQLite: true } },
});
console.log('Beat Slash', (await preview.ready).href);
for (const s of ['SIGINT', 'SIGTERM'])
  process.once(s, async () => {
    await preview.dispose();
    process.exit();
  });
