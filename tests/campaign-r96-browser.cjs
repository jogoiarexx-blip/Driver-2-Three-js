'use strict';
/**
 * R96 — percurso das 15 missões em navegador real: cada missão inicia na sua cidade,
 * mostra objetivo, roda alguns segundos sem erro, conclui pelo caminho real de
 * conclusão (triggerEndScreen), paga a recompensa uma única vez e aparece como feita no diário.
 * É um teste de integração, não substitui jogar cada missão.
 */
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const base=(process.env.DRIVER_QA_URL||'http://127.0.0.1:4173/').replace(/\/?$/,'/');
const PLAN={
 chicago:['story_tipoff','story_witness','story_train','story_drop','story_safehouse','story_intruder','story_caine','story_leaving'],
 havana:['story_havana_lead'],
 vegas:['story_vegas_ambulance','story_vegas_c4','story_vegas_heist'],
 rio:['story_rio_barge','story_rio_jericho','story_rio_helicopter']};
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||undefined,
   args:['--use-gl=angle','--use-angle=swiftshader','--enable-webgl','--ignore-gpu-blocklist','--enable-unsafe-swiftshader']});
 const page=await browser.newPage({viewport:{width:800,height:450}});
 page.setDefaultTimeout(600000);
 const errors=[];page.on('pageerror',e=>errors.push(String(e).slice(0,300)));
 if(process.env.THREE_LOCAL){await page.route(/cdnjs\.cloudflare\.com\/ajax\/libs\/three\.js\/r128\/three\.min\.js|cdn\.jsdelivr\.net\/npm\/three@0\.128\.0\/examples\/js\/loaders\/GLTFLoader\.js/,r=>r.fulfill({path:/GLTF/.test(r.request().url())?process.env.THREE_LOCAL+'/examples/js/loaders/GLTFLoader.js':process.env.THREE_LOCAL+'/build/three.min.js',contentType:'application/javascript'}));}
 await page.route(/fonts\.googleapis|fonts\.gstatic|cdn\.tailwindcss/,r=>r.abort());
 await page.addInitScript(()=>{
   localStorage.setItem('driver2-menu-preferences-v1',JSON.stringify({models:false,scanlines:false,reducedMotion:true}));
   localStorage.setItem('driver2-graphics-v1',JSON.stringify({preset:'muito_baixo'}));});
 const report={};
 try{
  await page.goto(base,{waitUntil:'domcontentloaded',timeout:120000});
  await page.waitForFunction(()=>window.DriverBoot&&window.THREE);
  await page.evaluate(()=>window.DriverBoot.start('ride'));
  await page.waitForFunction(()=>DriverGame?.city?.ready&&DriverBoot.sessionReady);
  for(const [city,types] of Object.entries(PLAN)){
   if(city!=='chicago'){
     await page.evaluate(c=>DriverGame.requestCityChange(c),city);
     await page.waitForFunction(c=>DriverGame.currentCityKey===c&&DriverGame.city.ready&&DriverBoot.sessionReady&&DriverGame.openWorld.cityKey===c,city);
   }
   for(const type of types){
     const r=await page.evaluate(async type=>{
       const g=DriverGame,out={type};
       const wait=ms=>new Promise(r=>setTimeout(r,ms));
       try{
         g.startMission(type);
         await wait(1500);
         out.started=g.missionType===type;
         out.active=!!g.missionActive||!!g.missionStarting||g.missionType===type;
         out.objective=(document.getElementById('objective-banner')?.textContent||'').trim().slice(0,80);
         out.hasTarget=!!(g.targetCar||g.c4State?.active||g.trainLine||g.city?.missionStart||g.missionTarget);
         const bal=g.openWorld.economy.balance;
         g.triggerEndScreen(type.replace('story_','').toUpperCase()+' CONCLUÍDA!','Teste de integração R96');
         await wait(300);
         out.done=g.completedMissions.has(type);
         out.paid=g.openWorld.economy.balance-bal;
         g.triggerEndScreen(type+' CONCLUÍDA!','repetição');          // não paga duas vezes
         out.paidTwice=g.openWorld.economy.balance-bal-out.paid;
         const j=DriverCampaignFlow.journal(g.completedMissions,DriverOpenWorld.missionReward);
         out.journal=j.flatMap(c=>c.missions).find(m=>m.type===type)?.state;
       }catch(e){out.error=String(e).slice(0,200)}
       return out;
     },type);
     report[type]=r;
     console.log(JSON.stringify(r));
     // volta ao passeio livre antes da próxima
     await page.evaluate(()=>{try{DriverGame.startMission('freeroam')}catch(_){}});
     await page.waitForTimeout(500);
   }
  }
  for(const [type,r] of Object.entries(report)){
   assert.ok(!r.error,type+': '+r.error);
   assert.ok(r.started,type+' inicia');
   assert.ok(r.done,type+' conclui');
   assert.ok(r.paid>0,type+' paga recompensa');
   assert.equal(r.paidTwice,0,type+' não paga duas vezes');
   assert.equal(r.journal,'done',type+' no diário');
  }
  assert.deepEqual(errors,[],'sem erros de página');
  console.log('campaign-r96-browser OK',Object.keys(report).length,'missões');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)});
