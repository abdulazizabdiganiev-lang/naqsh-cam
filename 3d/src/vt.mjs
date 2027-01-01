import {chromium} from 'playwright'; import http from 'http'; import fs from 'fs';
let html=fs.readFileSync('dist/index.html','utf8'), ver=fs.readFileSync('dist/ver.txt','utf8'), loads=0, nw=false;
const s=http.createServer((q,r)=>{const u=q.url.split('?')[0]; if(u==='/'){loads++;r.writeHead(200,{'content-type':'text/html','cache-control':'max-age=600'});return r.end(nw?html.replace(`N3D_VER='${ver}'`,`N3D_VER='${+ver+9}'`):html)} if(u==='/ver.txt')return r.end(nw?String(+ver+9):ver); if(!fs.existsSync('dist'+u)){r.writeHead(404);return r.end()} r.end(fs.readFileSync('dist'+u))}).listen(8126);
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']});const c=await b.newContext();const p=await c.newPage();
const v=()=>p.evaluate(()=>window.N3D_VER);
await p.goto('http://localhost:8126/#demo');await p.waitForTimeout(1500);console.log('eski',await v()===ver,'yuklash',loads);
nw=true;const q=await c.newPage();await q.goto('http://localhost:8126/#demo');await q.waitForTimeout(2500);console.log('yangi',await q.evaluate(()=>window.N3D_VER)===String(+ver+9),'yuklash',loads,await q.isVisible('#top'));
await b.close();s.close();
