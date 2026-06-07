/**
 * Minimal PNG placeholder assets for Expo.
 * Run: node scripts/create-assets.js
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const assetsDir = path.join(__dirname, '..', 'assets');

// 1x1 teal PNG (valid minimal PNG)
const PNG_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

const buf = Buffer.from(PNG_BASE64, 'base64');

if (!fs.existsSync(assetsDir)) fs.mkdirSync(assetsDir, { recursive: true });

for (const name of ['icon.png', 'splash-icon.png', 'adaptive-icon.png']) {
  fs.writeFileSync(path.join(assetsDir, name), buf);
  console.log('Created', name);
}
