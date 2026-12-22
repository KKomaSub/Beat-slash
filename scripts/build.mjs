import { build } from 'esbuild';
import { rmSync, mkdirSync, writeFileSync, cpSync, existsSync, readFileSync } from 'node:fs';
rmSync('dist/client', { recursive: true, force: true });
mkdirSync('dist/client', { recursive: true });
await build({
  entryPoints: ['server/worker.ts'],
  outfile: 'dist/worker.js',
  bundle: true,
  external: ['cloudflare:workers'],
  format: 'esm',
  target: 'es2022',
  minify: true,
});
const config = {
  name: 'beat-slash',
  main: 'worker.js',
  compatibility_date: '2026-12-22',
  workers_dev: true,
  assets: { directory: './client' },
  durable_objects: { bindings: [{ name: 'ROOMS', class_name: 'BeatRoom' }] },
  migrations: [{ tag: 'v1', new_sqlite_classes: ['BeatRoom'] }],
  observability: {
    enabled: true,
    traces: { enabled: true, head_sampling_rate: 0.02 },
    logs: { enabled: true, head_sampling_rate: 0.1 },
  },
};
writeFileSync('dist/wrangler.json', JSON.stringify(config, null, 2));
cpSync('public', 'dist/client', { recursive: true });
if (existsSync('app/main.tsx')) {
  const bundle = await build({
    entryPoints: ['app/main.tsx'],
    outdir: 'dist/client',
    external: ['/art/*'],
    entryNames: 'game-[hash]',
    format: 'esm',
    target: 'es2022',
    jsx: 'automatic',
    minify: true,
    bundle: true,
    metafile: true,
    legalComments: 'inline',
  });
  const files = Object.keys(bundle.metafile.outputs).map((p) => p.replace('dist/client/', '/'));
  writeFileSync(
    'dist/client/index.html',
    readFileSync('app/index.html', 'utf8')
      .replace(
        'GAME_JS',
        files.find((x) => x.endsWith('.js')),
      )
      .replace(
        'GAME_CSS',
        files.find((x) => x.endsWith('.css')),
      ),
  );
}
