const fs=require('node:fs'),path=require('node:path');
const read=p=>fs.readFileSync(path.join(__dirname,p),'utf8');
const script='const referenceFacts='+read('quiz-data.json')+';\n'+['ledger.js','core.js','lessons.js','questions.js',...['icons','art','state','dashboard','pages','editor','family','account','notes','tasks','paid','payouts','planner','events'].map(f=>'client/'+f+'.js')].map(read).join('\n;\n');
new Function(script);
const html=`<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="theme-color" content="#f6f8f8"><title>DoneFirst · Family controls</title><style>${read('client/style.css')+'\n'+read('client/upgrade.css')+'\n'+read('client/money.css')+'\n'+read('client/additions.css')}</style></head>
<body><div id="offline" class="connected" hidden>Connection lost. Waiting for the latest family rules.</div>
<div id="app"></div><dialog id="sheet" class="sheet"></dialog><script>${script}</script></body></html>`;
fs.writeFileSync(path.join(__dirname,'index.html'),html);
