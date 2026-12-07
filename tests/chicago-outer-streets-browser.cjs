'use strict';
/** Chicago em Chromium: pista física, navegação e mapa dos setores ao norte. */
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
  await page.waitForFunction(()=>window.DriverGame?.city?.ready&&window.DriverBoot.sessionReady&&DriverGame.openWorld?.places?.length);
  const report=await page.evaluate(()=>{
   const g=DriverGame,c=g.city,origin=g.getPlayerPosition();
   g.isPaused=true;
   const goals=[
     ['00_05',-480,480],['03_10',-82,1200],['04_09',80,1040],
     ['04_10',4,1160],['06_07',313.5,800]
   ];
   const routes=goals.map(([sector,x,z])=>{
     const route=DriverPursuitNavigation.plan(c,origin,{x,z});
     return {sector,x,z,steps:route?.length||0,road:DriverWorldMap.classify(c,x,z)};
   });
   const car=g.playerCar;
   car.x=320;car.z=385;car.y=0;car.heading=0;car.speed=0;
   car.updateTransform();
   let leftRoad=false;
   for(let i=0;i<1800&&car.z<815&&!car.isSubmerged;i++){
     car.updatePhysics(1/60,{up:true},c,g.effects,g.audio,true);
     if(car.z>420&&!DriverChicagoOuterStreets.contains(c,car.x,car.z))leftRoad=true;
   }
   return {edges:c.chicagoOuterStreets.edges.size,routes,origin,
     grass:DriverWorldMap.classify(c,41,686),
     drive:{x:car.x,z:car.z,damage:car.damage,submerged:car.isSubmerged,leftRoad}};
  });
  console.log(JSON.stringify(report));
  assert.ok(report.edges>=100,'ruas conectadas');
  assert.ok(report.routes.every(route=>route.steps>0&&route.road==='road'),'cinco destinos ligados ao centro');
  assert.equal(report.grass,'ground','o mapa não desenha ruas sobre o terreno vazio');
  assert.ok(report.drive.z>=815&&!report.drive.submerged&&!report.drive.leftRoad,'carro cruza a extensão sem teleporte');
  assert.equal(report.drive.damage,0,'trajeto sem colisão');
  assert.deepEqual(errors,[],'sem erros de página');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)});
