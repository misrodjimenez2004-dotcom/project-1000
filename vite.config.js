import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';

function appShell() {
  return {
    name: 'project-1000-app-shell',
    apply: 'build',
    generateBundle: {
      order: 'post',
      handler(output, bundle) {
        const publicPaths = ['manifest.webmanifest', 'icons/button-192.png', 'icons/button-512.png', 'icons/apple-touch-icon.png'];
        const template = readFileSync(new URL('./src/service-worker.js', import.meta.url), 'utf8');
        const hash = createHash('sha256').update(template);
        for (const [name, entry] of Object.entries(bundle)) {
          hash.update(name).update(entry.type === 'chunk' ? entry.code : entry.source);
        }
        for (const path of publicPaths) {
          hash.update(readFileSync(new URL('./public/' + path, import.meta.url)));
        }
        const shell = ['', ...Object.keys(bundle).filter(name => name.startsWith('assets/')), ...publicPaths];
        this.emitFile({
          type: 'asset',
          fileName: 'sw.js',
          source: template
            .replace('BUILD_ID', JSON.stringify(hash.digest('hex').slice(0, 16)))
            .replace('SHELL_FILES', JSON.stringify(shell.map(path => '/' + path)))
        });
      }
    }
  };
}

export default defineConfig({
  plugins: [appShell()],
  build: {
    outDir: 'dist'
  }
});
