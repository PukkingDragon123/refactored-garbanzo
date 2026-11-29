// Turn a single-file build page into a body-only page for hosts that provide their own
// <!doctype>/<head>/<body> skeleton.
//   node scripts/artifact.mjs                        dist-single/index.html -> dist-single/zealandia.html
//   node scripts/artifact.mjs shark.html mango.html  dist-single/shark.html -> dist-single/mango.html
import { readFileSync, writeFileSync } from 'node:fs';

const inName = process.argv[2] ?? 'index.html';
const outName = process.argv[3] ?? 'zealandia.html';
const src = readFileSync(`dist-single/${inName}`, 'utf8');
const pick = (re) => [...src.matchAll(re)].map(m => m[0]);
const head = src.slice(src.indexOf('<head>') + 6, src.indexOf('</head>'));
const body = src.slice(src.indexOf('<body>') + 6, src.lastIndexOf('</body>'));
const title = pick(/<title>[\s\S]*?<\/title>/g)[0] ?? '<title>Project Zealandia</title>';
const links = pick(/<link[^>]+fonts\.googleapis\.com[^>]*>/g).concat(pick(/<link[^>]+rel="preconnect"[^>]*>/g));
const styles = pick(/<style[\s\S]*?<\/style>/g).filter(s => head.includes(s));
const scripts = pick(/<script[\s\S]*?<\/script>/g).filter(s => head.includes(s));
const out = [title, ...links, ...styles, body.trim(), ...scripts].join('\n');
writeFileSync(`dist-single/${outName}`, out);
console.log(`wrote dist-single/${outName}`, (out.length / 1024).toFixed(1) + ' KB');
