'use strict';
/** Navegador real (R98): troca de armas e pacote de save unificado. */
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const base=(process.env.DRIVER_QA_URL||'http://127.0.0.1:4173/').replace(/\/?$/,'/');
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||undefined,
   args:['--use-gl=angle','--use-angle=swiftshader','--enable-webgl','--ignore-gpu-blocklist','--enable-unsafe-swiftshader']});
 const page=await browser.newPage({viewport:{width:960,height:540}});
 page.setDefaultTimeout(300000);
 const errors=[];page.on('pageerror',e=>errors.push(String(e).slice(0,300)));
 if(process.env.THREE_LOCAL){await page.route(/cdnjs\.cloudflare\.com\/ajax\/libs\/three\.js\/r128\/three\.min\.js|cdn\.jsdelivr\.net\/npm\/three@0\.128\.0\/examples\/js\/loaders\/GLTFLoader\.js/,r=>r.fulfill({path:/GLTF/.test(r.request().url())?process.env.THREE_LOCAL+'/examples/js/loaders/GLTFLoader.js':process.env.THREE_LOCAL+'/build/three.min.js',contentType:'application/javascript'}));}
 await page.route(/fonts\.googleapis|fonts\.gstatic|cdn\.tailwindcss/,r=>r.abort());
 await page.addInitScript(()=>{
   localStorage.setItem('driver2-menu-preferences-v1',JSON.stringify({models:false,scanlines:false,reducedMotion:true}));
   localStorage.setItem('driver2-graphics-v1',JSON.stringify({preset:'baixo'}));});
 try{
  await page.goto(base,{waitUntil:'domcontentloaded',timeout:120000});
  await page.waitForFunction(()=>window.DriverBoot&&window.THREE);
  await page.evaluate(()=>window.DriverBoot.start('ride'));
  await page.waitForFunction(()=>window.DriverGame?.city?.ready&&window.DriverBoot.sessionReady&&DriverGame.weaponR95);
  const r=await page.evaluate(()=>{
   const g=DriverGame,W=g.weaponR95,T=g.tanner,out={};
   g.mode='on_foot';T.setVisible(true);T.setPosition(0,0,-20,0);
   W.toggle();W.update(.5);
   out.cycle=[];
   for(let i=0;i<3;i++){W.cycle();out.cycle.push(W.cur+':'+W.mag+':'+(W.parentKey));W.update(.5);}
   // SMG: fogo contínuo
   while(W.cur!=='submetralhadora'){W.cycle();W.update(.5);}
   g.input.fire=true;let shots=0;const m0=W.mag;
   for(let i=0;i<20;i++){W.update(.05);}
   g.input.fire=false;out.smgShots=m0-W.mag;
   // pacote de save
   g.openWorld.economy.credit(123,'r98','job');g.openWorld.economy.persist();
   const txt=DriverSaveBundleR98.exportBundle(localStorage);
   out.valid=DriverSaveBundleR98.validate(txt).ok;
   out.bad=DriverSaveBundleR98.validate(txt.replace('\"balance\":','\"balance\":1')).ok;
   // painel Resumo mostra os botões
   g.openWorld.openPanel(null,'progress');
   out.buttons=!!document.querySelector('#ow-panel button[data-a="saveExport"]')&&!!document.querySelector('#ow-panel button[data-a="saveImport"]');
   g.openWorld.closePanel();
   return out;
  });
  console.log(JSON.stringify(r));
  assert.equal(r.cycle.length,3);
  assert.ok(r.cycle[0].startsWith('submetralhadora:30:'));
  assert.ok(r.cycle[1].startsWith('espingarda:6:'));
  assert.ok(r.cycle[2].startsWith('pistola:'));
  assert.ok(r.smgShots>=6,'SMG deve disparar em rajada: '+r.smgShots);
  assert.equal(r.valid,true);assert.equal(r.bad,false);assert.equal(r.buttons,true);
  assert.deepEqual(errors,[]);
  console.log('weapons-save-r98-browser OK');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1);});
