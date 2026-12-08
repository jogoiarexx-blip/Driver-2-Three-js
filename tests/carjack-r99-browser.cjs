'use strict';
/** Navegador real (R99): roubo de carro animado e robustez de contexto. */
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const base=(process.env.DRIVER_QA_URL||'http://127.0.0.1:4173/').replace(/\/?$/,'/');
(async()=>{
 const browser=await chromium.launch({headless:true,args:['--use-gl=angle','--use-angle=swiftshader','--enable-webgl','--ignore-gpu-blocklist','--enable-unsafe-swiftshader']});
 const page=await browser.newPage({viewport:{width:960,height:540}});
 page.setDefaultTimeout(300000);
 const errors=[];page.on('pageerror',e=>errors.push(String(e).slice(0,300)));
 if(process.env.THREE_LOCAL)await page.route(/cdnjs\.cloudflare\.com\/ajax\/libs\/three\.js\/r128\/three\.min\.js|cdn\.jsdelivr\.net\/npm\/three@0\.128\.0\/examples\/js\/loaders\/GLTFLoader\.js/,r=>r.fulfill({path:/GLTF/.test(r.request().url())?process.env.THREE_LOCAL+'/examples/js/loaders/GLTFLoader.js':process.env.THREE_LOCAL+'/build/three.min.js',contentType:'application/javascript'}));
 await page.route(/fonts\.googleapis|fonts\.gstatic|cdn\.tailwindcss/,r=>r.abort());
 await page.addInitScript(()=>{
   localStorage.setItem('driver2-menu-preferences-v1',JSON.stringify({models:false,scanlines:false,reducedMotion:true}));
   localStorage.setItem('driver2-graphics-v1',JSON.stringify({preset:'baixo'}));});
 try{
  await page.goto(base,{waitUntil:'domcontentloaded',timeout:120000});
  await page.waitForFunction(()=>window.DriverBoot&&window.THREE);
  await page.evaluate(()=>window.DriverBoot.start('ride'));
  await page.waitForFunction(()=>window.DriverGame?.city?.ready&&window.DriverBoot.sessionReady&&DriverGame.carjackR99);
  const r=await page.evaluate(async()=>{
   const g=DriverGame,T=g.tanner,out={};
   const civ=g.vehicles.find(v=>v._civTrafficR99&&v!==g.playerCar);
   out.hasCiv=!!civ;
   g.mode='on_foot';T.setVisible(true);g.felony=0;
   T.setPosition(civ.x+2.2,civ.y||0,civ.z,0);
   g.toggleVehicleEnterExit();
   out.victims=g.carjackR99.victims.length;
   out.felony=g.felony;out.mount=!!g.vehicleMountTransition;out.speed=civ.speed;
   const p0={x:g.carjackR99.victims[0].m.position.x,z:g.carjackR99.victims[0].m.position.z};
   for(let i=0;i<30;i++)g.carjackR99.update(.05);
   const m=g.carjackR99.victims[0]?.m;
   out.fled=m?Math.hypot(m.position.x-p0.x,m.position.z-p0.z):-1;
   for(let i=0;i<100;i++)g.carjackR99.update(.05);
   out.removed=g.carjackR99.victims.length===0;
   out.touched=civ._playerTouchedR99;
   // robustez
   out.rob=!!window.__driverRobustnessR99&&Array.isArray(window.DriverErrors);
   return out;
  });
  console.log(JSON.stringify(r));
  assert.ok(r.hasCiv);assert.equal(r.victims,1);assert.ok(r.felony>=10);
  assert.equal(r.mount,true);assert.equal(r.speed,0);
  assert.ok(r.fled>2,'vítima deve fugir: '+r.fled);assert.equal(r.removed,true);
  assert.equal(r.touched,true);assert.equal(r.rob,true);
  assert.deepEqual(errors,[]);
  console.log('carjack-r99-browser OK');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1);});
