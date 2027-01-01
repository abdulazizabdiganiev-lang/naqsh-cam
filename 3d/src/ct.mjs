import * as T from 'three'; import { findCuts } from './cuts.js';
// to'rtburchak o'yiqlardan panel: cuts=[x0,y0,x1,y1,zBoshi,zOxiri] olib tashlangan hajm
function grid(W,H,t,cuts,rev){const u=(a)=>[...new Set(a)].sort((x,y)=>x-y),X=u([0,W,...cuts.flatMap(c=>[c[0],c[2]])]),Y=u([0,H,...cuts.flatMap(c=>[c[1],c[3]])]),Z=u([0,t,...cuts.flatMap(c=>[c[4],c[5]])]),o=[];
 const S=(i,j,k)=>{if(i<0||j<0||k<0||i>X.length-2||j>Y.length-2||k>Z.length-2)return false;const x=(X[i]+X[i+1])/2,y=(Y[j]+Y[j+1])/2,z=(Z[k]+Z[k+1])/2;return !cuts.some(c=>x>c[0]&&x<c[2]&&y>c[1]&&y<c[3]&&z>c[4]&&z<c[5])};
 for(let i=0;i<X.length-1;i++)for(let j=0;j<Y.length-1;j++)for(let k=0;k<Z.length-1;k++)if(S(i,j,k))for(const[d,z]of[[1,Z[k+1]],[-1,Z[k]]])if(!S(i,j,k+d)){const q=[[X[i],Y[j]],[X[i+1],Y[j]],[X[i+1],Y[j+1]],[X[i],Y[j+1]]];let I=[0,1,2,0,2,3];if((d<0)!==!!rev)I=I.slice().reverse();for(const n of I)o.push(...q[n],z)}
 return o}
const ext=(s,t,seg)=>{const g=new T.ExtrudeGeometry(s,{depth:t,bevelEnabled:false,curveSegments:seg});return [...(g.index?g.toNonIndexed():g).attributes.position.array]};
const rr=(p,x,y,w,h,r)=>{p.moveTo(x+r,y);p.lineTo(x+w-r,y);p.absarc(x+w-r,y+r,r,-Math.PI/2,0,false);p.lineTo(x+w,y+h-r);p.absarc(x+w-r,y+h-r,r,0,Math.PI/2,false);p.lineTo(x+r,y+h);p.absarc(x+r,y+h-r,r,Math.PI/2,Math.PI,false);p.lineTo(x,y+r);p.absarc(x+r,y+r,r,Math.PI,Math.PI*1.5,false);return p};
let bad=0;const ck=(n,pos,W,H,want,t=16)=>{const q=pos.map(v=>Math.round(v*100)/100),g=findCuts(q,[0,0,0,W,H,t],[]).cuts.map(c=>`${c.name} ${c.face} ${c.size}${c.extra?' '+c.extra:''}`).sort().join(' | '),w=want.sort().join(' | ');if(g!==w)bad++;console.log(g===w?'OK ':'XATO',n,g===w?'':`\n   bor: ${g}\n   kerak: ${w}`)};
for(const rev of[0,1]){const r=rev?' (teskari)':'';
 ck('butun paz A'+r,grid(560,720,16,[[540,0,544,720,6,16]],rev),560,720,['Paz A 720 × 4 chuqurligi 10']);
 ck('butun paz B'+r,grid(560,720,16,[[540,0,544,720,0,10]],rev),560,720,['Paz B 720 × 4 chuqurligi 10']);
 ck('bir chetli paz'+r,grid(560,720,16,[[0,100,500,104,8,16]],rev),560,720,['Paz A 500 × 4 chuqurligi 8']);
 ck('8+8'+r,grid(560,720,16,[[100,0,104,720,8,16],[300,0,304,720,0,8]],rev),560,720,['Paz A 720 × 4 chuqurligi 8','Paz B 720 × 4 chuqurligi 8']);
 ck('10+6'+r,grid(560,720,16,[[100,50,104,600,6,16],[300,50,304,600,0,6]],rev),560,720,['Paz A 550 × 4 chuqurligi 10','Paz B 550 × 4 chuqurligi 6']);
 ck('burchakda fals'+r,grid(560,720,16,[[550,0,560,720,8,16]],rev),560,720,['Paz A 720 × 10 chuqurligi 8']);
 ck('oyiq+paz'+r,grid(560,720,16,[[540,0,544,720,6,16],[538,650,560,720,0,16]],rev),560,720,['Paz A 650 × 4 chuqurligi 10',"O'yiq T 22 × 70"]);
 ck('kesik paz ustida'+r,grid(560,720,16,[[100,0,104,720,6,16],[80,200,200,300,0,16]],rev),560,720,['Paz A 200 × 4 chuqurligi 10','Paz A 420 × 4 chuqurligi 10',"Kesik T 120 × 100 teshib o'tgan"]);
 ck('kesik+oyiq'+r,grid(900,560,16,[[200,100,700,400,0,16],[876,490,900,560,0,16],[300,500,400,560,0,16]],rev),900,560,["Kesik T 500 × 300 teshib o'tgan","O'yiq T 24 × 70","O'yiq T 100 × 60"]);
 ck('ikki chuqurlik'+r,grid(560,720,16,[[100,50,120,600,10,16],[106,50,114,600,4,16]],rev),560,720,['Paz A 550 × 6 chuqurligi 6','Paz A 550 × 6 chuqurligi 6','Paz A 550 × 8 chuqurligi 12']);
 ck('ozi'+r,grid(560,720,16,[],rev),560,720,[]);
}
const plain=(W,H)=>{const s=new T.Shape();s.moveTo(0,0);s.lineTo(W,0);s.lineTo(W,H);s.lineTo(0,H);s.closePath();return s};
for(const seg of[2,6,12,24]){let s=plain(600,400);s.holes=[rr(new T.Path(),100,100,200,200,10)];ck('R10 kesik '+seg,ext(s,16,seg),600,400,["Kesik T 200 × 200 teshib o'tgan · R10"]);
 s=plain(600,400);s.holes=[rr(new T.Path(),30,50,540,4,2)];ck('yumaloq uchli '+seg,ext(s,16,seg),600,400,["Kesik T 540 × 4 teshib o'tgan · R2"]);
 if(seg>2){s=plain(600,400);const c=new T.Path();c.absarc(300,200,51.05,0,Math.PI*2,true);s.holes=[c];ck('aylana '+seg,ext(s,16,seg*2),600,400,["Kesik T Ø102 teshib o'tgan"]);}
 for(const R of[3,50,200])ck(`burchaklar R${R} `+seg,ext(rr(new T.Shape(),0,0,600,500,R),16,seg),600,500,Array(4).fill('Yumaloq burchak T R'+R));}
{const s=new T.Shape();s.moveTo(0,0);s.lineTo(575,0);const R=2002,a=Math.asin(287.5/R);s.lineTo(575,400);s.absarc(287.5,400+R*Math.cos(a),R,-Math.PI/2+a,-Math.PI/2-a,true);s.lineTo(0,0);ck('yassi yoy',ext(s,16,24),575,400,["Yoy kesim T 575 × 20.8 R2002.1"]);}
{const s=new T.Shape();s.moveTo(50,0);s.lineTo(600,0);s.lineTo(600,400);s.lineTo(0,400);s.lineTo(0,50);s.closePath();ck('qiya',ext(s,16,8),600,400,['Qiya kesim T 50 × 50']);}
{const s=plain(600,400);const c=new T.Path();c.moveTo(100,100);for(const q of[[200,100],[220,120],[220,200],[100,200]])c.lineTo(...q);c.closePath();s.holes=[c];ck('faskali kesik',ext(s,16,8),600,400,["Kesik T 120 × 100 teshib o'tgan"]);}
console.log(bad?bad+' TA XATO':'HAMMASI TOGRI');process.exit(bad?1:0);
