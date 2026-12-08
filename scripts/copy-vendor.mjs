import { copyFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const vendorDir = join(root, 'public', 'vendor');
mkdirSync(vendorDir, { recursive: true });

const files = [
  [join(root, 'node_modules/pdfjs-dist/build/pdf.min.mjs'), join(vendorDir, 'pdf.mjs')],
  [join(root, 'node_modules/pdfjs-dist/build/pdf.worker.min.mjs'), join(vendorDir, 'pdf.worker.mjs')],
  [join(root, 'node_modules/mammoth/mammoth.browser.min.js'), join(vendorDir, 'mammoth.browser.min.js')]
];

for (const [from, to] of files) {
  copyFileSync(from, to);
  console.log(`Copied ${to}`);
}
