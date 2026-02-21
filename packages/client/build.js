import { build } from 'esbuild';
import { cpSync, mkdirSync } from 'node:fs';

mkdirSync('dist', { recursive: true });

// Copy HTML
cpSync('index.html', 'dist/index.html');

// Bundle TypeScript
await build({
  entryPoints: ['src/index.ts'],
  bundle: true,
  outfile: 'dist/bundle.js',
  format: 'esm',
  target: 'es2022',
  minify: false,
  sourcemap: true,
});

console.log('Client built to dist/');
