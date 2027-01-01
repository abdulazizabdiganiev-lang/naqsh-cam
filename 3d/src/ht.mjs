import fs from 'fs';const s=fs.readFileSync('app.js','utf8');const i=s.indexOf('export function clipHole'),j=s.indexOf('function panelHoles');
const {clipHole}=await import('data:text/javascript,'+encodeURIComponent(s.slice(i,j)));const b=[0,0,0,600,400,16];let bad=0;
const ck=(n,A,Q,h,w)=>{const c=clipHole(A,Q,h,b),g=c?[c.at,c.len,+c.flip,+c.thru].join():'yoq';if(g!==w){bad++}console.log(g===w?'OK':'XATO',n,g,w)};
ck('old yuza',[100,50,16],[0,0,-1],13,'0,13,0,0');ck('orqa yuza',[100,50,0],[0,0,1],13,'0,13,0,0');ck('teshib',[100,50,16],[0,0,-1],16,'0,16,0,1');
ck('teskari yonalish',[100,50,3],[0,0,1],13,'13,13,1,0');ck('qoshni paneldan',[-16,200,8],[1,0,0],50,'16,34,0,0');ck('10 tepadan',[100,50,26],[0,0,-1],18,'10,8,0,0');
ck('yon qirra',[0,200,8],[1,0,0],34,'0,34,0,0');ck('3x1',[100,50,16],[0,0,-1],1,'0,1,0,0');ck('tashqarida',[100,50,16],[0,0,1],30,'yoq');ck('yonida',[100,401,16],[0,0,-1],10,'yoq');ck('0.1 farq',[100,50,16.1],[0,0,-1],13,`${16.1-16},13,0,0`);
process.exit(bad?1:0)
