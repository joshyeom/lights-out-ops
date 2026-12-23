/// <reference types="vitest/config" />
import { existsSync, readdirSync, statSync } from 'node:fs';
import { defineConfig, type Plugin } from 'vite';

/** public/audio 안에 있는 파일 목록을 빌드에 넣는다. 없는 파일을 요청하지 않아 404 오류가 나지 않는다. */
function audioManifest(): Plugin {
  const id = 'virtual:audio-manifest', root = new URL('./public/audio/', import.meta.url).pathname;
  const walk = (dir: string, base: string, out: Record<string, number>): void => {
    if (!existsSync(dir)) return;
    for (const f of readdirSync(dir)) {
      const full = dir + '/' + f, st = statSync(full);
      if (st.isDirectory()) walk(full, base + f + '/', out);
      else if (/\.(ogg|mp3|m4a|wav)$/.test(f)) out[(base + f).replace(/\.\w+$/, '')] = 1, out[base + f] = st.size;
    }
  };
  return {
    name: 'audio-manifest',
    resolveId: s => (s === id ? '\0' + id : null),
    load(s) {
      if (s !== '\0' + id) return null;
      const out: Record<string, number> = {};
      walk(root.replace(/\/$/, ''), '', out);
      return 'export default ' + JSON.stringify(Object.keys(out).filter(k => /\.\w+$/.test(k)));
    },
  };
}

export default defineConfig({
  base: './',
  server: { watch: { ignored: ['**/shots/**', '**/android/**'] } },
  plugins: [audioManifest()],
  build: { target: 'chrome90', assetsInlineLimit: 0, chunkSizeWarningLimit: 900 },
  test: { include: ['tests/**/*.test.ts'], testTimeout: 60000 },
});
