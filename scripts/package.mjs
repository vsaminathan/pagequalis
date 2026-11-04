// Zips the contents of dist/ (manifest.json at the zip root) for Chrome Web Store upload.
import AdmZip from 'adm-zip';
import { mkdirSync, readFileSync } from 'node:fs';

const { version } = JSON.parse(readFileSync('dist/manifest.json', 'utf8'));
mkdirSync('release', { recursive: true });
const out = `release/pagequalis-${version}.zip`;
const zip = new AdmZip();
zip.addLocalFolder('dist');
zip.writeZip(out);
console.log(`Created ${out}`);
