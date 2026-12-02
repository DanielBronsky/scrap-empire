import { defineConfig, type Plugin, type ResolvedConfig } from 'vite';
import react from '@vitejs/plugin-react';
import fs from 'node:fs';
import path from 'node:path';
import gameAssets from './src/game/gameAssets.json';
import derivedTextures from './derived-assets/textures.json';
import { CRITICAL_DESERT } from './src/game/criticalAssets';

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
        if (a.format === 'glb') glbRefs(root, a.path).forEach((f) => files.add(f));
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

/** External images (and buffers) a GLB references, project-relative. */
function glbRefs(root: string, p: string): string[] {
  const buf = fs.readFileSync(path.join(root, p));
  const json = JSON.parse(buf.toString('utf8', 20, 20 + buf.readUInt32LE(12)));
  return [...(json.images ?? []), ...(json.buffers ?? [])]
    .filter((ref: { uri?: string }) => ref.uri && !ref.uri.startsWith('data:'))
    .map((ref: { uri: string }) => path.posix.join(path.posix.dirname(p), decodeURI(ref.uri)));
}

/**
 * Task 014 (build only): <link rel="preload"> for the critical tier of the default (desert) look — its models, their
 * pack atlases, derived atlases and the ground/rust textures — so they download while the JS bundle is still
 * arriving instead of after it runs. `as`/`crossorigin` match how three requests them (FileLoader fetch for models,
 * <img crossorigin=anonymous> for images), so the preloaded responses are reused, not fetched twice.
 * `?look=classic` (comparison mode) needs a subset; the garage and desert textures are then unused bytes.
 */
function criticalPreload(): Plugin {
  // pack atlases, derived atlases, sand colour + rust; models of CRITICAL_DESERT
  let root = '';
  return {
    name: 'scrap-empire-critical-preload',
    apply: 'build',
    configResolved(c) {
      root = c.root;
    },
    transformIndexHtml() {
      const crit = new Set<string>(CRITICAL_DESERT);
      const models: string[] = [];
      const images = new Set<string>();
      for (const a of gameAssets as { key: string; path: string; format: string; atlas: string | null }[]) {
        if (!crit.has(a.key)) continue;
        models.push(a.path);
        if (a.atlas) images.add(a.atlas);
        if (a.format === 'glb') glbRefs(root, a.path).forEach((f) => images.add(f));
      }
      // the sand normal map is deferred (scene/desert.ts loadSandNormal)
      for (const t of derivedTextures.textures) if (!t.file.includes('_nor_')) images.add(t.file);
      const href = (p: string) => './' + p.split('/').map(encodeURIComponent).join('/');
      return [
        ...models.map((p) => ({ tag: 'link', attrs: { rel: 'preload', as: 'fetch', crossorigin: 'anonymous', href: href(p) }, injectTo: 'head' as const })),
        ...[...images].map((p) => ({ tag: 'link', attrs: { rel: 'preload', as: 'image', crossorigin: 'anonymous', href: href(p) }, injectTo: 'head' as const })),
      ];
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
  plugins: [react(), gameIndex(), gameAssetFiles(), criticalPreload()],
  publicDir: false,
  base: './',
  server: { port: 5174 },
  build: {
    outDir: 'dist-game',
    rolldownOptions: { input: 'game.html' },
    chunkSizeWarningLimit: 1500,
  },
});
