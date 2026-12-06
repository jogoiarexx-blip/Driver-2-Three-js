'use strict';
/** Navegador real (R93): Tanner a pé desliza em paredes, fôlego, analógico. */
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
  await page.waitForFunction(()=>window.DriverGame?.city?.ready&&window.DriverBoot.sessionReady);
  const r=await page.evaluate(()=>{
    const g=DriverGame,c=g.city,T=g.tanner,out={};
    // Procura uma parede (caixa de prédio) com calçada livre em frente.
    let spot=null;
    for(const b of c.buildingBoxes){
      if(b.maxX-b.minX<8||b.maxZ-b.minZ<8)continue;
      const x=b.minX-1.5,z=(b.minZ+b.maxZ)/2;           // ao lado da face oeste
      if(!c.isPointBlocked(x,z,.55,0)&&!c.isWaterAt(x,z)&&!c.isPointBlocked(x,z-6,.55,0)){spot={x,z,b};break}
    }
    if(!spot)return {skip:true};
    g.mode='on_foot';T.setVisible(true);
    T.setPosition(spot.x,c.getGroundHeightAt(spot.x,spot.z,0),spot.z,0);
    // heading: andar em direção +X (para dentro da parede) com leve +Z => diagonal
    T.heading=Math.atan2(1,.5);        // sin h =~ .89 (x), cos h =~ .45 (z)
    const z0=T.group.position.z,x0=T.group.position.x;
    for(let i=0;i<40;i++)T.update(.05,{up:true},c);
    out.dx=T.group.position.x-x0;out.dz=T.group.position.z-z0;
    out.blockedStill=c.isPointBlocked(T.group.position.x,T.group.position.z,.55,0);
    // Fôlego: correr gasta, esgota e libera só após recuperar 25%.
    T.setPosition(0,0,-20,0);T.stamina=100;T.exhausted=false;
    let n=0;while(!T.exhausted&&n<400){T.update(.05,{up:true,sprint:true},c);n++}
    out.exhaustedAfter=n*.05;out.stamina0=T.stamina;
    const before=T.group.position.z;
    for(let i=0;i<10;i++)T.update(.05,{up:true,sprint:true},c);
    out.walkedWhileExhausted=T.group.position.z-before;   // 10*.05*8.5 ≈ 4.25 (andando)
    for(let i=0;i<120;i++)T.update(.05,{},c);
    out.recovered=T.stamina;out.exhaustedFlag=T.exhausted;
    // Analógico: meio gatilho = mais lento que cheio; stick gira proporcional.
    T.setPosition(0,0,-20,0);T.heading=0;
    const a0=T.group.position.z;for(let i=0;i<20;i++)T.update(.05,{throttleAxis:.2},c);
    const slow=T.group.position.z-a0;
    T.setPosition(0,0,-20,0);T.heading=0;
    const b0=T.group.position.z;for(let i=0;i<20;i++)T.update(.05,{throttleAxis:1},c);
    out.slow=slow;out.fast=T.group.position.z-b0;
    T.heading=0;T.update(.1,{steerAxis:1},c);const h1=T.heading;
    T.heading=0;T.update(.1,{steerAxis:.5},c);out.turnFull=h1;out.turnHalf=T.heading;
    g.mode='driving';T.setVisible(false);
    return out});
  console.log(JSON.stringify(r));
  if(r.skip){console.log('sem parede adequada: ignorado');}
  else{
    assert.ok(Math.abs(r.dz)>3,'deslizou ao longo da parede (dz='+r.dz+')');
    assert.ok(!r.blockedStill,'não entrou na parede');
    assert.ok(r.exhaustedAfter>5&&r.exhaustedAfter<12,'esgota em ~7 s');
    assert.ok(r.walkedWhileExhausted>3,'sem fôlego ainda anda');
    assert.ok(r.recovered>=90&&r.exhaustedFlag===false,'recupera');
    assert.ok(r.fast>r.slow*1.8,'analógico proporcional');
    assert.ok(Math.abs(r.turnHalf*2-r.turnFull)<1e-6,'giro proporcional ao stick');
  }
  assert.deepEqual(errors,[]);
  console.log('R93 Tanner a pé OK');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)});
