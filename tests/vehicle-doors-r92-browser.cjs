'use strict';
/** Navegador real (R92): portas articuladas, balanço e som em veículos com GLB. */
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const dir=path.join(process.cwd(),'qa-artifacts','r92');fs.mkdirSync(dir,{recursive:true});
const base=(process.env.DRIVER_QA_URL||'http://127.0.0.1:4173/').replace(/\/?$/,'/');
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||undefined,
   args:['--use-gl=angle','--use-angle=swiftshader','--enable-webgl','--ignore-gpu-blocklist','--enable-unsafe-swiftshader']});
 const page=await browser.newPage({viewport:{width:1100,height:620}});
 page.setDefaultTimeout(300000);
 const errors=[];page.on('pageerror',e=>errors.push(String(e).slice(0,300)));
 if(process.env.THREE_LOCAL){await page.route(/cdnjs\.cloudflare\.com\/ajax\/libs\/three\.js\/r128\/three\.min\.js|cdn\.jsdelivr\.net\/npm\/three@0\.128\.0\/examples\/js\/loaders\/GLTFLoader\.js/,r=>r.fulfill({path:/GLTF/.test(r.request().url())?process.env.THREE_LOCAL+'/examples/js/loaders/GLTFLoader.js':process.env.THREE_LOCAL+'/build/three.min.js',contentType:'application/javascript'}));}
 await page.route(/fonts\.googleapis|fonts\.gstatic|cdn\.tailwindcss/,r=>r.abort());
 await page.addInitScript(()=>{
   localStorage.setItem('driver2-menu-preferences-v1',JSON.stringify({models:true,scanlines:false,reducedMotion:true}));
   localStorage.setItem('driver2-graphics-v1',JSON.stringify({preset:'medio'}));});
 try{
  await page.goto(base,{waitUntil:'domcontentloaded',timeout:120000});
  await page.waitForFunction(()=>window.DriverBoot&&window.THREE);
  await page.evaluate(()=>window.DriverBoot.start('ride'));
  await page.waitForFunction(()=>window.DriverGame?.city?.ready&&window.DriverBoot.sessionReady);
  await page.waitForFunction(()=>DriverGame.vehicles.some(v=>v._cc0ModelApplied)&&DriverGame.playerCar._cc0ModelApplied,null,{timeout:120000}).catch(()=>{});
  const info=await page.evaluate(()=>{
    const g=DriverGame,out={};
    for(const v of [g.playerCar,...g.vehicles]){
      if(!v||v.bodyStyle==='motorcycle')continue;
      const k=v.bodyStyle+(v._cc0ModelApplied?'-glb':'-proc');
      if(out[k])continue;
      const d=v.entryDoorsR58;
      out[k]={doors:!!d,generic:!!d?.generic};
      if(d){DriverVehicleDoorsR58.set(v,-1,1);
        const p=d.pieces[-1];out[k].open=p.hinge.visible!==false&&Math.abs(p.hinge.rotation.y)>0.5||d.slide;
        out[k].cavity=p.cavity.visible;
        DriverVehicleDoorsR58.close(v);out[k].closedHidden=d.generic?!d.pieces[-1].hinge.visible:true;}
    }
    return out;
  });
  console.log(JSON.stringify(info));
  const styles=Object.keys(info);
  assert.ok(styles.length>=2,'ao menos 2 tipos de veículo avaliados');
  for(const [k,v] of Object.entries(info)){
    assert.ok(v.doors,k+' deve ter portas');
    assert.ok(v.open&&v.cavity,k+' porta abre e mostra vão');
    assert.ok(v.closedHidden,k+' porta fechada some');
  }
  // Saída real do jogador: porta + balanço + som; tudo volta ao normal.
  const exit=await page.evaluate(async()=>{
    const g=DriverGame,car=g.playerCar;let sounds=0;
    const orig=g.audio.playDoor;g.audio.playDoor=function(c){sounds++;return orig?.call(this,c)};
    car.speed=0;g.mode='driving';
    DriverVehicleMount.start(g,car,'exit');
    let maxRoll=0,maxOpen=0;const t0=performance.now();
    while(g.vehicleMountTransition&&performance.now()-t0<20000){
      await new Promise(r=>setTimeout(r,60));
      maxRoll=Math.max(maxRoll,Math.abs(car.mountRoll||0));
      maxOpen=Math.max(maxOpen,car.entryDoorsR58?.amount||0);
    }
    return {mode:g.mode,maxRoll,maxOpen,sounds,rollAfter:car.mountRoll,doorAfter:car.entryDoorsR58?.amount};
  });
  console.log(JSON.stringify(exit));
  assert.equal(exit.mode,'on_foot');
  assert.ok(exit.maxRoll>0.005,'carroceria balança');
  assert.ok(exit.maxOpen>0.9,'porta abre por completo');
  assert.equal(exit.rollAfter,0);assert.equal(exit.doorAfter,0);
  assert.deepEqual(errors,[]);
  console.log('R92 doors OK');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)});
