// Local-only static server for dist/ (integration tests with the app on :3000).
// Not part of the Pages build output; never deploy it.
//   CPF_APP_ORIGIN=http://localhost:3000 CPF_ACCOUNT_ENABLED=true CPF_PRESETS_ENABLED=true bash ops/build-pages.sh
//   node ops/serve-local.mjs            # http://localhost:4173
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize, resolve } from 'node:path';

const root = resolve(process.argv[2] || 'dist');
const port = Number(process.env.PORT || 4173);
const types = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8', '.xml': 'application/xml', '.ico': 'image/x-icon',
};

createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  let path = normalize(decodeURIComponent(url.pathname)).replace(/^([\\/])+/, '');
  if (path === '' || path.endsWith('/') || path.endsWith('\\')) path = join(path, 'index.html');
  const file = resolve(root, path);
  try {
    if (!file.startsWith(root) || path.startsWith('_') || !(await stat(file)).isFile()) throw new Error('404');
    res.writeHead(200, { 'Content-Type': types[extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    res.end(await readFile(file));
  } catch {
    res.writeHead(404, { 'Content-Type': types['.html'] });
    res.end(await readFile(join(root, '404.html')).catch(() => 'Not found'));
  }
}).listen(port, 'localhost', () => console.log(`serving ${root} on http://localhost:${port}`));
