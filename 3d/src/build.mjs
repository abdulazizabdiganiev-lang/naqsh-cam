import { buildSync } from 'esbuild'; import fs from 'fs';
const js = buildSync({ entryPoints: ['app.js'], bundle: true, minify: true, write: false, target: 'es2020' }).outputFiles[0].text.replace(/<\/script/g, '<\\/script');
fs.mkdirSync('dist', { recursive: true });
fs.writeFileSync('dist/index.html', fs.readFileSync('index.src.html', 'utf8').replace('/*BUNDLE*/', () => js));
console.log(js.length);
import fsv from 'fs'; const ver=String(Math.floor(Date.now()/1000)), hp='dist/index.html'; fsv.writeFileSync(hp, fsv.readFileSync(hp,'utf8').replace('/*VER*/',()=>ver)); fsv.writeFileSync('dist/ver.txt', ver);
