// Small static server with no dependencies: node serve.mjs, then open http://localhost:8080
import http from 'http';import fs from 'fs';import path from 'path';import {fileURLToPath} from 'url';
const root=path.dirname(fileURLToPath(import.meta.url)),port=+process.env.PORT||8080;
const type={'.html':'text/html; charset=utf-8','.js':'text/javascript','.mjs':'text/javascript','.jpg':'image/jpeg','.mp4':'video/mp4','.txt':'text/plain'};
http.createServer((q,r)=>{let p;try{p=decodeURIComponent(q.url.split('?')[0])}catch{r.writeHead(400).end();return}
  const f=path.join(root,p==='/'?'index.html':p);if(f!==root&&!f.startsWith(root+path.sep)){r.writeHead(403).end();return}
  fs.stat(f,(e,s)=>{if(e||!s.isFile()){r.writeHead(404).end('Not found');return}r.writeHead(200,{'content-type':type[path.extname(f)]||'application/octet-stream','content-length':s.size});fs.createReadStream(f).pipe(r)})}).listen(port,'127.0.0.1',()=>console.log(`Buksan: http://localhost:${port}`));
