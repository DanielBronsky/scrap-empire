import { defineConfig, type Plugin, type ResolvedConfig } from 'vite';
import react from '@vitejs/plugin-react';
import fs from 'node:fs';
import path from 'node:path';

interface ManifestModel {
  path: string;
  preferredFormat: string;
  preview: string | null;
}
interface ManifestLibrary {
  licenseFile: string | null;
  sourceFile: string | null;
  textureVariations: string[];
}

/**
 * Asset Lab = internal tool, built separately from the future game (`dist-asset-lab/`).
 * The game will get its own Vite config and copy only the assets it actually uses.
 *
 * In dev, Vite serves asset-library/ straight from the project root.
 * In production, copy only what the viewer actually loads: one preferred format per model
 * (plus its external textures), previews and license files. FBX/OBJ duplicates are left out.
 */
function assetLibrary(): Plugin {
  let config: ResolvedConfig;
  return {
    name: 'scrap-empire-asset-library',
    apply: 'build',
    configResolved(c) {
      config = c;
    },
    writeBundle() {
      const root = config.root;
      const outDir = path.resolve(root, config.build.outDir);
      const manifest = JSON.parse(fs.readFileSync(path.join(root, 'asset-manifest.json'), 'utf8')) as {
        libraries: ManifestLibrary[];
        models: ManifestModel[];
      };
      const files = new Set<string>();
      for (const lib of manifest.libraries) {
        if (lib.licenseFile) files.add(lib.licenseFile);
        if (lib.sourceFile) files.add(lib.sourceFile);
        lib.textureVariations.forEach((t) => files.add(t));
      }
      // Derived (recolored) atlases + their provenance files.
      const derived = JSON.parse(fs.readFileSync(path.join(root, 'derived-assets/manifest.json'), 'utf8')) as { file: string }[];
      derived.forEach((d) => files.add(d.file));
      files.add('derived-assets/README.md');
      for (const m of manifest.models) {
        files.add(m.path);
        if (m.preview) files.add(m.preview);
        if (m.preferredFormat === 'glb') {
          const buf = fs.readFileSync(path.join(root, m.path));
          const json = JSON.parse(buf.toString('utf8', 20, 20 + buf.readUInt32LE(12)));
          for (const ref of [...(json.images ?? []), ...(json.buffers ?? [])]) {
            if (ref.uri && !ref.uri.startsWith('data:')) {
              files.add(path.posix.join(path.posix.dirname(m.path), decodeURI(ref.uri)));
            }
          }
        }
      }
      let bytes = 0;
      for (const f of files) {
        const src = path.join(root, f);
        const dst = path.join(outDir, f);
        fs.mkdirSync(path.dirname(dst), { recursive: true });
        fs.copyFileSync(src, dst);
        bytes += fs.statSync(src).size;
      }
      config.logger.info(`asset-library: copied ${files.size} files (${(bytes / 1048576).toFixed(1)} MB)`);
    },
  };
}

/** Dev convenience: open the lab at `/` instead of `/asset-lab.html`. */
function labIndex(): Plugin {
  return {
    name: 'scrap-empire-asset-lab-index',
    configureServer(server) {
      server.middlewares.use((req, _res, next) => {
        if (req.url === '/' || req.url?.startsWith('/?')) req.url = '/asset-lab.html' + req.url.slice(1);
        next();
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), labIndex(), assetLibrary()],
  publicDir: false,
  build: {
    outDir: 'dist-asset-lab',
    rolldownOptions: { input: 'asset-lab.html' },
    // three + R3F + the inlined manifest; acceptable for an internal tool.
    chunkSizeWarningLimit: 2000,
  },
});
