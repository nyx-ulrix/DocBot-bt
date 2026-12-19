// Static server for the Unity Brotli WebGL build (sets Content-Encoding: br). Usage: node tools/serve-webgl.js webgl 8080
const http = require('http'), fs = require('fs'), path = require('path');
const [dir, port] = [path.resolve(process.argv[2]), +process.argv[3] || 8080];
const types = { '.html': 'text/html', '.js': 'application/javascript', '.wasm': 'application/wasm', '.data': 'application/octet-stream', '.css': 'text/css', '.png': 'image/png', '.ico': 'image/x-icon', '.json': 'application/json' };
http.createServer((req, res) => {
  let p = path.join(dir, decodeURIComponent(req.url.split('?')[0]));
  if (!p.startsWith(dir)) return res.writeHead(403).end();
  if (fs.existsSync(p) && fs.statSync(p).isDirectory()) p = path.join(p, 'index.html');
  if (!fs.existsSync(p)) return res.writeHead(404).end('not found');
  const headers = {};
  let ext = path.extname(p);
  if (ext === '.br') { headers['Content-Encoding'] = 'br'; ext = path.extname(p.slice(0, -3)); }
  headers['Content-Type'] = types[ext] || 'application/octet-stream';
  res.writeHead(200, headers); fs.createReadStream(p).pipe(res);
}).listen(port, () => console.log('serving ' + dir + ' on ' + port));
