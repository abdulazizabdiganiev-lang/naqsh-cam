import {chromium} from 'playwright'; import http from 'http'; import fs from 'fs';
const H=fs.readFileSync('dist/index.html');const s=http.createServer((q,r)=>{const u=q.url.split('?')[0];if(u==='/demo.n3d'||u==='/ver.txt')return r.end(fs.readFileSync('dist'+u));r.writeHead(u==='/'?200:404,{'content-type':'text/html'});r.end(H)}).listen(8127);
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']});const p=await b.newPage();let got='';
await p.route('**/object/public/n3d/**',r=>{got=r.request().url().split('/').pop();r.fulfill({body:fs.readFileSync('dist/demo.n3d')})});
for(const u of ['/oshxona-variant-2-abcdefgh23','/#dbv3ejgg3j6ccpyyybts','/','/boshqa']){got='';await p.goto('about:blank');await p.goto('http://localhost:8127'+u);await p.waitForTimeout(1500);console.log(u,got,await p.isVisible('#top'),(await p.innerText('#mt').catch(()=>'')))}
await b.close();s.close();
