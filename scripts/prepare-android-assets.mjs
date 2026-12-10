import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');
const distDir = path.join(rootDir, 'dist');
const androidPublicDir = path.join(
  rootDir,
  'android',
  'app',
  'src',
  'main',
  'assets',
  'public'
);

if (!fs.existsSync(distDir)) {
  console.error(
    'Build output not found in dist/. Run "npm run build" before preparing Android assets.'
  );
  process.exit(1);
}

fs.rmSync(androidPublicDir, { recursive: true, force: true });
fs.mkdirSync(androidPublicDir, { recursive: true });
fs.cpSync(distDir, androidPublicDir, { recursive: true, force: true });

const copiedFiles = [];
function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walk(full);
    } else {
      copiedFiles.push(path.relative(androidPublicDir, full));
    }
  }
}
walk(androidPublicDir);

console.log(
  `Synced ${copiedFiles.length} built web assets from dist/ -> android/app/src/main/assets/public/`
);
