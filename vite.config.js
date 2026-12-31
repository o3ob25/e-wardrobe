import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import fs from 'node:fs';
import path from 'node:path';

function injectServiceWorkerManifestPlugin() {
  let outDir = 'dist';
  return {
    name: 'e-wardrobe-sw-precache',
    configResolved(config) {
      outDir = config.build.outDir || 'dist';
    },
    writeBundle(_options, bundle) {
      const swPath = path.resolve(outDir, 'sw.js');
      if (!fs.existsSync(swPath)) return;

      const pkgPath = path.resolve(process.cwd(), 'package.json');
      let pkgVersion = '1.4.0';
      try {
        const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf-8'));
        if (pkg?.version) pkgVersion = pkg.version;
      } catch {
        // ignore
      }

      const assetUrls = new Set([
        '/',
        '/index.html',
        '/manifest.webmanifest',
        '/manifest.webmanifest?v=4',
        '/apple-touch-icon.png?v=4',
        '/icon-512.png?v=4',
      ]);

      for (const fileName of Object.keys(bundle)) {
        if (fileName.endsWith('.map')) continue;
        if (fileName === 'sw.js') continue;
        // Skip heavy optional ML/WASM runtime bundles (~24MB) from eager mobile precache
        if (fileName.endsWith('.wasm') || /(?:^|\/)ort\./i.test(fileName)) continue;
        assetUrls.add(`/${fileName}`);
      }

      const buildStamp = Date.now().toString(36);
      const cacheName = `e-wardrobe-static-v${pkgVersion}-${buildStamp}`;
      const rawSw = fs.readFileSync(swPath, 'utf-8');
      const compiledSw = rawSw
        .replace("'__EWARDROBE_STATIC_CACHE__'", JSON.stringify(cacheName))
        .replace('__EWARDROBE_PRECACHE_URLS__', JSON.stringify(Array.from(assetUrls)));

      fs.writeFileSync(swPath, compiledSw, 'utf-8');
    },
  };
}

export default defineConfig({
  plugins: [react(), injectServiceWorkerManifestPlugin()],
  server: {
    port: 5174,
    strictPort: true,
    host: true,
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          vendor: ['react', 'react-dom', 'lucide-react'],
          supabase: ['@supabase/supabase-js'],
        },
      },
    },
  },
});
