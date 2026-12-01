import { defineConfig, type Plugin, type ResolvedConfig } from 'vite';
import react from '@vitejs/plugin-react';
import fs from 'node:fs';
import path from 'node:path';
import gameAssets from './src/game/gameAssets.json';
import derivedTextures from './derived-assets/textures.json';

/**
 * Phase 2.0 prototype — separate entry (`game.html`) and output (`dist-game/`), independent of the Asset Lab.
 * Build copies ONLY the models listed in src/game/gameAssets.json (+ their external textures, the derived
 * atlases they use and the pack license/source files) + the derived 512² ground/rust textures of
 * derived-assets/textures.json (Task 006). The rest of asset-library/ is never shipped.
 * Internal prototype: candidates are not production-approved (docs/ASSET_CREDITS.md).
 */
function gameAssetFiles(): Plugin {
  let config: ResolvedConfig;
  return {
    name: 'scrap-empire-game-assets',
    apply: 'build',
    configResolved(c) {
      config = c;
    },
    writeBundle() {
      const root = config.root;
      const outDir = path.resolve(root, config.build.outDir);
      const files = new Set<string>();
      for (const a of gameAssets as { path: string; format: string; atlas: string | null; license: string }[]) {
        files.add(a.path);
        files.add(a.license);
        if (a.atlas) files.add(a.atlas);
        if (a.format === 'glb') {
          const buf = fs.readFileSync(path.join(root, a.path));
          const json = JSON.parse(buf.toString('utf8', 20, 20 + buf.readUInt32LE(12)));
          for (const ref of [...(json.images ?? []), ...(json.buffers ?? [])]) {
            if (ref.uri && !ref.uri.startsWith('data:')) files.add(path.posix.join(path.posix.dirname(a.path), decodeURI(ref.uri)));
          }
        }
      }
      for (const t of derivedTextures.textures) {
        files.add(t.file);
        files.add(t.license);
      }
      let bytes = 0;
      for (const f of files) {
        const dst = path.join(outDir, f);
        fs.mkdirSync(path.dirname(dst), { recursive: true });
        fs.copyFileSync(path.join(root, f), dst);
        bytes += fs.statSync(dst).size;
      }
      config.logger.info(`game assets: copied ${files.size} files (${(bytes / 1024).toFixed(0)} KB)`);
    },
  };
}

/** Dev convenience: open the game at `/`. */
function gameIndex(): Plugin {
  return {
    name: 'scrap-empire-game-index',
    configureServer(server) {
      server.middlewares.use((req, _res, next) => {
        if (req.url === '/' || req.url?.startsWith('/?')) req.url = '/game.html' + req.url.slice(1);
        next();
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), gameIndex(), gameAssetFiles()],
  publicDir: false,
  base: './',
  server: { port: 5174 },
  build: {
    outDir: 'dist-game',
    rolldownOptions: { input: 'game.html' },
    chunkSizeWarningLimit: 1500,
  },
});
