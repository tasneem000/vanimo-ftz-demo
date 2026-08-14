import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const outDir = path.join(root, 'dist', 'embed');

fs.mkdirSync(outDir, { recursive: true });
fs.copyFileSync(
  path.join(root, 'embed-demo.html'),
  path.join(outDir, 'embed-demo.html'),
);

console.log('Copied embed-demo.html → dist/embed/embed-demo.html');
