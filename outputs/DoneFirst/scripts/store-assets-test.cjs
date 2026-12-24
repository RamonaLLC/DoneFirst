'use strict';
const {chromium}=require('playwright'),sharp=require('sharp'),fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url'),a=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),out=path.join(root,'store-assets');
(async()=>{
 fs.mkdirSync(out,{recursive:true});
 const executable=process.env.DONEFIRST_TEST_BROWSER;
 const browser=await chromium.launch({headless:true,executablePath:executable,args:['--disable-background-networking','--disable-component-update','--no-first-run']});
 try{
  const context=await browser.newContext({viewport:{width:400,height:710},deviceScaleFactor:3,isMobile:true,hasTouch:true,locale:'en-US'});
  await context.route('**/*',route=>route.request().url().startsWith('file:')||route.request().url().startsWith('data:')?route.continue():route.abort());
  const page=await context.newPage(),errors=[];page.on('pageerror',err=>errors.push(err.message));
  await page.goto(pathToFileURL(path.join(root,'index.html')).href);
  await page.waitForSelector('#app button');
  await page.evaluate(()=>{
    // Purely fictional screenshot profiles/apps; never use the live family's data.
    const names=['Puzzle Game','Video Player','Builder Game','Music Player','Brain Teasers','Web Browser'];
    for(const person of demoStore.family.kids)person.apps.forEach((app,i)=>{app.name=names[i]||'Sample App';delete app.pkg;app.style=['game','art','game','music','book','browser'][i]||'game';});
    demoStore.family.kids[0].name='Alex';demoStore.family.kids[1].name='Sam';
    demoStore.family.alerts=[];page='home';syncDemo();
  });
  await page.screenshot({path:path.join(out,'01-parent-dashboard.png')});
  await page.locator('[data-do="app:app3"]').click();
  await page.locator('[data-do="limit:app3"]').click();
  a.equal(await page.locator('[name=repeatUsage]').isChecked(),true);
  a.equal(await page.locator('[name=hours]').inputValue(),'3');
  await page.locator('[name=name]').fill('Music break after 3 hours');
  await page.locator('[name=count]').selectOption('25');
  a.equal(await page.locator('[name=count]').inputValue(),'25');
  await page.screenshot({path:path.join(out,'02-usage-limit.png')});
  await page.locator('#editorForm button[type=submit]').click();
  await page.waitForFunction(()=>demoStore.family.kids[0].rules.some(r=>r.name==='Music break after 3 hours'&&r.repeatUsage===true&&r.minutes===180&&r.quiz?.count===25));
  await page.evaluate(()=>{demoStore.role='child';demoStore.family.kids[0].daily.byDevice.demo.app3=180;page='home';closeSheet();syncDemo();});
  const task=await page.evaluate(()=>v.tasks.find(x=>x.i===-1&&x.rid===k.rules.find(r=>r.name==='Music break after 3 hours').id));
  a.ok(task,'repeating quiz due at usage threshold');
  const taskSelector='[data-do="task:'+task.rid+':-1:'+task.round+'"]';
  const dialogTask=page.locator('#sheet[open] '+taskSelector);
  if(await dialogTask.count())await dialogTask.click();else await page.locator('#app '+taskSelector).click();
  await page.locator('[data-do="start:'+task.rid+':'+task.round+'"]').click();
  await page.waitForFunction(()=>session?.questions?.length===25);
  a.match(await page.locator('#sheet').innerText(),/Question 1 of 25/);
  await page.screenshot({path:path.join(out,'03-child-quiz.png')});
  await page.evaluate(()=>{closeSheet();demoStore.role='parent';page='reviews';syncDemo();});
  await page.waitForSelector('[data-do^="review:"]');
  await page.waitForTimeout(4200);await page.screenshot({path:path.join(out,'04-photo-review.png')});
  a.deepEqual(errors,[]);
 }finally{await browser.close();}
 fs.copyFileSync(path.join(root,'client/icon-512.png'),path.join(out,'app-icon-512.png'));
 const icon=fs.readFileSync(path.join(root,'client/icon-512.png')).toString('base64');
 const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="500" viewBox="0 0 1024 500">
 <defs><linearGradient id="g" x2="1" y2="1"><stop stop-color="#073e34"/><stop offset="1" stop-color="#087c62"/></linearGradient></defs>
 <rect width="1024" height="500" fill="url(#g)"/><circle cx="960" cy="20" r="220" fill="#ffffff" opacity=".07"/><circle cx="120" cy="460" r="240" fill="#f6f8f8" opacity=".06"/>
 <defs><clipPath id="round"><rect x="88" y="145" width="200" height="200" rx="38"/></clipPath></defs><image href="data:image/png;base64,${icon}" x="88" y="145" width="200" height="200" clip-path="url(#round)"/>
 <text x="332" y="232" fill="#fff" font-family="Arial,sans-serif" font-size="70" font-weight="700">DoneFirst</text>
 <text x="336" y="292" fill="#d4f5e8" font-family="Arial,sans-serif" font-size="30">Tasks first. Screen time next.</text>
 <rect x="336" y="324" width="108" height="6" rx="3" fill="#e7c875"/>
 </svg>`;
 await sharp(Buffer.from(svg)).flatten({background:'#087c62'}).png().toFile(path.join(out,'feature-graphic-1024x500.png'));
 for(const file of fs.readdirSync(out).filter(f=>f.endsWith('.png'))){const m=await sharp(path.join(out,file)).metadata();console.log(file+' '+m.width+'x'+m.height);}
 console.log('UI selectors, repeating 25-question limit, and sample photo review verified.');
})().catch(err=>{console.error(err);process.exitCode=1});
