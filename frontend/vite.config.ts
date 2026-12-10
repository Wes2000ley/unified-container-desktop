import { readFile } from 'node:fs/promises';
import { fileURLToPath, URL } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const browserLicenses: [string, string][] = [
  ['Unified Container Desktop', '../LICENSE'],
  ['Unified Container Desktop notices', '../NOTICE'],
  ['Unified Container Desktop frontend', './LICENSE'],
  [
    'Bulletproof React reference',
    './THIRD_PARTY_LICENSES/bulletproof-react.txt',
  ],
  [
    'Claude Code React reference',
    './THIRD_PARTY_LICENSES/claude-code-react-boilerplate.txt',
  ],
  ['Vue template reference', './THIRD_PARTY_LICENSES/vue-template.txt'],
  ...[
    'react',
    'react-dom',
    'scheduler',
    '@xterm/xterm',
    '@xterm/addon-fit',
    'modern-tar',
  ].map<[string, string]>((name) => [name, `./node_modules/${name}/LICENSE`]),
  ['Vite module preload polyfill', './node_modules/vite/LICENSE.md'],
];

export default defineConfig(({ mode }) => {
  const demo = mode === 'demo';
  const test = process.env.UCD_TEST_BRIDGE === '1';
  return {
    base: demo ? '/demos/ucd/app/' : '/',
    plugins: [
      react(),
      demo && {
        name: 'portfolio-browser-demo',
        transformIndexHtml: {
          order: 'pre',
          handler: () => [
            {
              tag: 'meta',
              attrs: {
                'http-equiv': 'Content-Security-Policy',
                content:
                  "default-src 'self'; connect-src 'none'; form-action 'none'; object-src 'none'; base-uri 'none'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:",
              },
              injectTo: 'head-prepend',
            },
          ],
        },
        async generateBundle() {
          const entries = await Promise.all(
            browserLicenses.map(
              async ([name, filename]) =>
                `${name}\n${await readFile(new URL(filename, import.meta.url), 'utf8')}`,
            ),
          );
          this.emitFile({
            type: 'asset',
            fileName: 'LICENSES.txt',
            source: entries.join('\n\n'),
          });
        },
      },
    ],
    build: {
      outDir: demo ? '.demo-dist' : test ? '.test-dist' : 'dist',
    },
    resolve: {
      alias:
        demo || test
          ? [
              {
                find: '@wailsio/runtime',
                replacement: fileURLToPath(
                  new URL('./tests/fixtures/fake-runtime.ts', import.meta.url),
                ),
              },
            ]
          : [],
    },
    server: { strictPort: true },
  };
});
