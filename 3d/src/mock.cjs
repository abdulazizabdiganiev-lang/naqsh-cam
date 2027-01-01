// Bazis muhitining soxta nusxasi: haqiqiy skript shu yerda ishlaydi
const vm=require('vm'),fs=require('fs'),cp=require('child_process');
const V=(x,y,z)=>({x,y,z});
class O{constructor(n){this.Name=n;this.ArtPos='';this.Visible=true;this.List=false;this.o=V(0,0,0);this.ax=[[1,0,0],[0,1,0],[0,0,1]];}
 NToGlobal(v){const a=this.ax;return V(...[0,1,2].map(i=>a[0][i]*v.x+a[1][i]*v.y+a[2][i]*v.z));}
 ToGlobal(v){const g=this.NToGlobal(v);return V(g.x+this.o.x,g.y+this.o.y,g.z+this.o.z);}}
const TX={};function mt(n){return TX[n]=TX[n]||{MaterialName:n,DiffuseColor:/Белый/.test(n)?0xF0F4F8:/фасад/.test(n)?0xC8D8E4:0x7099C0,TransparentValue:0,PathAbsolute:()=>/Дуб/.test(n)?'/tmp/oak.png':''}}
function tris(x0,y0,z0,x1,y1,z1){const p=[...Array(8)].map((_,i)=>V(i&1?x1:x0,i&2?y1:y0,i&4?z1:z0));const q=[0,2,1,1,2,3,4,5,6,5,7,6,0,1,4,1,5,4,2,6,3,3,6,7,0,4,2,2,4,6,1,3,5,3,7,5];
 const t=[];for(let i=0;i<36;i+=3){const v=[p[q[i]],p[q[i+1]],p[q[i+2]]],T=w=>({x:w.x/600,y:w.y/1200});t.push({Vertex1:v[0],Vertex2:v[1],Vertex3:v[2],TexCoord1:T(v[0]),TexCoord2:T(v[1]),TexCoord3:T(v[2])});};return{Count:12,Triangles:t};}
class TFurnPanel extends O{}class TFastener extends O{}class TFurnBlock extends O{IsFastener(){return !!this.hw}}class TFurnAsm extends O{}class TSize3D extends O{}
let pos=0;
const W='ЛДСП Дуб Вотан 16\r123',B='ЛДСП Белый 16',F='МДФ фасад ваниль 16';
function pan(n,mat,w,h,t,at,ax,tx=2){const p=new TFurnPanel(n);p.ArtPos=String(++pos);p.MaterialName=mat;p.ContourWidth=w;p.ContourHeight=h;p.Thickness=t;p.o=V(...at);p.ax=ax;p.TextureOrientation=tx;
 p.GMin=V(0,0,0);p.GMax=V(w,h,t);p.TriListsCount=1;p.TriLists=[tris(0,0,0,w,h,t)];p.TriLists[0].Material=mt(mat);p.Contour=[[0,0,w,0],[w,0,w,h],[w,h,0,h],[0,h,0,0]].map(q=>({Pos1:{x:q[0],y:q[1]},Pos2:{x:q[2],y:q[3]}}));p.Butts={Count:2,0:{Material:'ПВХ 2мм',Thickness:2,ElemIndex:0},1:{Material:'ПВХ 2мм',Thickness:2,ElemIndex:1}};return p;}
const FR=[[1,0,0],[0,1,0],[0,0,1]],SD=[[0,0,1],[0,1,0],[-1,0,0]],HR=[[1,0,0],[0,0,-1],[0,1,0]];
function blk(n,k,a=0,C=TFurnBlock){const b=new C(n);b.List=true;b.Count=k.length;k.forEach((c,i)=>b[i]=c);b.AnimType=a;b.DatumMode=0;b.DoorAngle=90;return b;}
function screw(x,y,z,d){const f=new TFastener('Евровинт 7x50');f.o=V(x,y,z);f.ax=d>0?[[0,1,0],[0,0,1],[1,0,0]]:[[0,1,0],[0,0,-1],[-1,0,0]];f.GMin=V(-3,-3,0);f.GMax=V(3,3,50);f.TriListsCount=process.env.NOSH?0:1;f.TriLists=[tris(-3,-3,0,3,3,50)];
 f.Holes={Count:2,0:{Position:V(0,0,0),Direction:V(0,0,1),Diameter:7,Depth:16},1:{Position:V(0,0,16),Direction:V(0,0,1),Diameter:5,Depth:40}};return f;}
function leg(x,z){const f=new TFastener('Ножка 100');f.o=V(x,0,z);f.GMin=V(-20,-100,-20);f.GMax=V(20,0,20);f.TriListsCount=1;f.TriLists=[tris(-20,-100,-20,20,0,20)];f.Holes={Count:0};return f;}
function cab(n,x,y,w,h,d,fac,kind){const k=[pan('Бок левый',B,d,h,16,[x+16,y,0],SD),pan('Бок правый',B,d,h,16,[x+w,y,0],SD),pan('Дно',B,w-32,d,16,[x+16,y,d],HR,1),pan('Полка',B,w-32,d-20,16,[x+16,y+h/2,d-20],HR,1),pan('Крышка',B,w-32,d,16,[x+16,y+h-16,d],HR,1),pan('ДВП задняя','ХДФ 4',w-4,h-4,4,[x+2,y+2,-4],FR)];
 if(kind!=='up')k.push(leg(x+60,60),leg(x+w-60,60),leg(x+60,d-60),leg(x+w-60,d-60));
 for(const zz of [60,d-60]){k.push(screw(x,y+8,zz,1),screw(x+w,y+8,zz,-1));}
 if(kind==='box'){for(let i=0;i<3;i++){const bh=h/3,by=y+i*bh;k.push(blk('Ящик '+(i+1),[pan('Фасад ящика',fac,w-4,bh-4,16,[x+2,by+2,d],FR,1),pan('Боковина ящика',B,d-50,bh-60,16,[x+50,by+30,30],SD,1),pan('Боковина ящика',B,d-50,bh-60,16,[x+w-34,by+30,30],SD,1),pan('Дно ящика','ХДФ 4',w-84,d-50,4,[x+42,by+26,d-20],HR)],8));}}
 else{const hw=w/2;k.push(blk('Дверь левая',[pan('Фасад',fac,hw-3,h-4,16,[x+2,y+2,d],FR)],2),blk('Дверь правая',[pan('Фасад',fac,hw-3,h-4,16,[x+hw+1,y+2,d],FR)],3));}
 const fr=blk('korpus',[blk('Блок1',k.filter(o=>!o.List))]);fr.hw=1;const fs=k.filter(o=>o.List).map(o=>{if(process.env.CUP&&o.AnimType<4){const lf=o.AnimType===2;o.AnimType=0;const P=o[0];const c=[100,h-100].map(yy=>{const f=new TFastener('35x13');f.o=V(P.o.x+(lf?22:P.ContourWidth-22),y+yy,d);f.GMin=V(-17,-17,0);f.GMax=V(17,17,13);f.TriListsCount=process.env.NOSH?0:1;f.GMin=V(-20,-20,-60);f.GMax=V(20,20,13);f.TriLists=[{Count:24,Material:mt('m'),Triangles:[...tris(-17,-17,0,17,17,12).Triangles,...tris(-8,-8,-60,8,8,-6).Triangles]}];f.Holes={Count:1,0:{Position:V(0,0,0),Direction:V(0,0,1),Diameter:35,Depth:13}};return f;});o=blk('FASAD NAKLADNOY',[o[0],...c]);}o.hw=1;return o;});return blk(n,[fr,...fs]);}
const kids=[cab('Пенал',0,100,600,2100,560,W),cab('Тумба мойка',600,100,800,720,560,W),cab('Тумба с ящиками',1400,100,600,720,560,W,'box'),cab('Тумба 800',2000,100,800,720,560,W),
 cab('Шкаф верхний 1',600,1480,800,720,320,F,'up'),cab('Шкаф верхний 2',1400,1480,600,720,320,F,'up'),cab('Шкаф верхний 3',2000,1480,800,720,320,F,'up')];
const top=pan('Столешница','Столешница серый бетон 38',2200,600,38,[600,820,600],HR,1);
const hid=pan('Скрытая',B,100,100,16,[0,0,0],FR);hid.Visible=false;const dim=new TSize3D('Размер');dim.GMin=V(0,0,0);dim.GMax=V(1,1,1);
const fr=pan('Габаритная рамка',process.env.FR?'x':'~$$$ModelLimits',7970,2515,4000,[-500,0,-50],FR);
const Model=blk('Model',[...kids,top,hid,dim,fr]);
const js=fs.readFileSync('bazis_script.js','utf8').replace('__URL__','http://x/f').replace('__KEY__','k'.repeat(32));
const msgs=[];
const req=m=>m==='child_process'?{execFileSync(c,a){if(a[0]==='-sSfL')return (process.env.OFF?(()=>{throw 1})():fs.readFileSync(process.env.CORE||'bazis_core.signed.js'));if(c[0]==='p')throw new Error('no ps');const f=a.find(s=>s[0]==='@').slice(1);fs.copyFileSync(f,'web/dist/demo.n3d');msgs.push(c+' '+a.join(' '));return Buffer.from(process.env.BAD?'<html>':'{"ok":true}');}}:require(m);
vm.runInNewContext(js,{TFurnPanel,TFastener,TFurnBlock,TFurnAsm,Model,Action:{ModelFilename:'C:\\Ish\\Oshxona namuna.b3d'},NewVector:V,alert:m=>msgs.push('ALERT '+m),require:req,Buffer,system:{askFileNameSave:()=>'/tmp/q'}});
console.log(msgs.join('\n'));console.log(fs.statSync('web/dist/demo.n3d').size);
