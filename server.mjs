// Server kecil tanpa dependensi.
//   node server.mjs        -> http://localhost:8080 (laptop saja)
//   node server.mjs --hp   -> tambah https di jaringan Wi-Fi, untuk dibuka dari HP
import { createServer } from 'node:http';
import { createServer as createSecure } from 'node:https';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { networkInterfaces } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(fileURLToPath(import.meta.url));
const FILES = {
  '/': ['index.html', 'text/html'],
  '/index.html': ['index.html', 'text/html'],
  '/style.css': ['style.css', 'text/css'],
  '/app.js': ['app.js', 'text/javascript'],
  '/body.js': ['body.js', 'text/javascript'],
  '/garments.js': ['garments.js', 'text/javascript'],
  '/fabric.js': ['fabric.js', 'text/javascript'],
  '/photo.js': ['photo.js', 'text/javascript'],
  '/test/preview.html': ['test/preview.html', 'text/html'],
  '/test/titik.html': ['test/titik.html', 'text/html'],
  '/assets/blank-1886001_1280.png': ['assets/blank-1886001_1280.png', 'image/png'],
  '/assets/blank-1886013_1280.png': ['assets/blank-1886013_1280.png', 'image/png'],
  '/assets/blank-1886008_1280.png': ['assets/blank-1886008_1280.png', 'image/png'],
  '/assets/isolated-t-shirt-1852114_1280.png': ['assets/isolated-t-shirt-1852114_1280.png', 'image/png'],
  '/assets/isolated-t-shirt-1852115_1280.png': ['assets/isolated-t-shirt-1852115_1280.png', 'image/png'],
};

async function handle(req, res) {
  const entry = FILES[req.url.split('?')[0]];
  if (!entry) { res.writeHead(404).end('Tidak ada'); return; }
  const [file, type] = entry;
  let body;
  try { body = await readFile(join(root, file)); } catch { res.writeHead(404).end('Tidak ada'); return; }
  res.writeHead(200, { 'content-type': type.startsWith('text/') ? `${type}; charset=utf-8` : type, 'cache-control': 'no-store' });
  res.end(body);
}

createServer(handle).listen(Number(process.env.PORT) || 8080, '127.0.0.1', function () {
  console.log(`\nLaptop : http://localhost:${this.address().port}`);
});

if (process.argv.includes('--hp')) startSecure();

function startSecure() {
  const dir = join(root, '.cert');
  const key = join(dir, 'key.pem');
  const cert = join(dir, 'cert.pem');
  if (!existsSync(cert)) {
    const gitOpenssl = 'C:\\Program Files\\Git\\usr\\bin\\openssl.exe';
    mkdirSync(dir, { recursive: true });
    try {
      execFileSync(existsSync(gitOpenssl) ? gitOpenssl : 'openssl', [
        'req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '365',
        '-subj', '/CN=kamar-pas-lokal', '-keyout', key, '-out', cert,
      ], { stdio: 'ignore' });
    } catch {
      console.error('Gagal membuat sertifikat (openssl tidak ada). Mode HP dilewati.');
      return;
    }
  }
  createSecure({ key: readFileSync(key), cert: readFileSync(cert) }, handle).listen(8443, '0.0.0.0', () => {
    const ips = Object.values(networkInterfaces()).flat()
      .filter((n) => n.family === 'IPv4' && !n.internal);
    for (const n of ips) console.log(`HP     : https://${n.address}:8443`);
    console.log('\nHP harus di Wi-Fi yang sama. Kalau browser HP memperingatkan sertifikat,');
    console.log('pilih "Lanjutan" lalu "Lanjutkan". Tutup jendela ini untuk mematikan.\n');
  });
}
