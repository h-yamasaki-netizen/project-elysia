// Standalone HTML for a static checkout, plus a flat Vite upload directory.
// Keep the GLBs, original sheets and comparison files external and lazy.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
const dist='studies/serena/dist',here='docs/v074';
const read=p=>fs.readFileSync(dist+'/'+p,'utf8');
const license=fs.readFileSync('node_modules/three/LICENSE','utf8');
let html=read('index.html').replace('</head>',()=>'<!-- Three.js\n'+license+'-->\n</head>');
fs.writeFileSync(dist+'/index.html',html);
const script=html.match(/<script[^>]+src="([^"]+)"[^>]*><\/script>/);
const link=html.match(/<link[^>]*rel="stylesheet"[^>]*href="([^"]+)"[^>]*>/);
assert(script&&link);
const js=read(script[1]).replaceAll('</script','<\\/script');
const css=read(link[1]);
html=html.replace('<html ','<html data-checkout="true" ').replace(script[0],'')
  .replace(link[0],()=>'<style>'+css+'</style>')
  .replace('</body>',()=>'<script type="module">'+js+'</script></body>');
fs.writeFileSync(here+'/study.html',html);
fs.mkdirSync(dist+'/'+here,{recursive:true});
for(const file of fs.readdirSync(here))if(/\.(jpg|mp4)$/.test(file))
  fs.copyFileSync(path.join(here,file),path.join(dist,here,file));
