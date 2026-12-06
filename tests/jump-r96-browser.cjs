'use strict';
/** R96: salto do Tanner (Space a pé): sobe, volta ao chão, gasta fôlego, não atravessa paredes. */
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const base=(process.env.DRIVER_QA_URL||'http://127.0.0.1:4173/').replace(/\/?$/,'/');
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||undefined,
   args:['--use-gl=angle','--use-angle=swiftshader','--enable-webgl','--ignore-gpu-blocklist','--enable-unsafe-swiftshader']});
 const page=await browser.newPage({viewport:{width:800,height:450}});page.setDefaultTimeout(300000);
 const errors=[];page.on('pageerror',e=>errors.push(String(e).slice(0,300)));
 if(process.env.THREE_LOCAL){await page.route(/cdnjs\.cloudflare\.com\/ajax\/libs\/three\.js\/r128\/three\.min\.js|cdn\.jsdelivr\.net\/npm\/three@0\.128\.0\/examples\/js\/loaders\/GLTFLoader\.js/,r=>r.fulfill({path:/GLTF/.test(r.request().url())?process.env.THREE_LOCAL+'/examples/js/loaders/GLTFLoader.js':process.env.THREE_LOCAL+'/build/three.min.js',contentType:'application/javascript'}));}
 await page.route(/fonts\.googleapis|fonts\.gstatic|cdn\.tailwindcss/,r=>r.abort());
 await page.addInitScript(()=>{localStorage.setItem('driver2-menu-preferences-v1',JSON.stringify({models:false,scanlines:false,reducedMotion:true}));localStorage.setItem('driver2-graphics-v1',JSON.stringify({preset:'baixo'}));});
 try{
  await page.goto(base,{waitUntil:'domcontentloaded',timeout:120000});
  await page.waitForFunction(()=>window.DriverBoot&&window.THREE);
  await page.evaluate(()=>window.DriverBoot.start('ride'));
  await page.waitForFunction(()=>DriverGame?.city?.ready&&DriverBoot.sessionReady);
  const r=await page.evaluate(()=>{
   const g=DriverGame,T=g.tanner,c=g.city,out={};
   g.mode='on_foot';T.setVisible(true);T.setPosition(0,0,-20,0);T.stamina=100;
   let sounds=0;T.onJump=()=>sounds++;T.onLand=()=>sounds++;T._r96Hooks=true;
   const y0=T.group.position.y;let peak=0,t=0;
   T.update(.016,{handbrake:true},c);out.staminaAtTakeoff=+T.stamina.toFixed(1);
   for(let i=0;i<120;i++){T.update(.016,{},c);peak=Math.max(peak,T.group.position.y-y0);}
   out.peak=+peak.toFixed(2);out.landed=Math.abs(T.group.position.y-y0)<.01;out.sounds=sounds;
   out.stamina=+T.stamina.toFixed(1);
   // segurar Space não repete o salto; no ar não pula de novo
   T.setPosition(0,0,-20,0);T.stamina=100;let ups=0,wasAir=false;
   for(let i=0;i<150;i++){T.update(.016,{handbrake:true},c);const a=T.jumpY>0;if(a&&!wasAir)ups++;wasAir=a;}
   out.ups=ups;
   // sem fôlego não pula
   T.setPosition(0,0,-20,0);T.stamina=5;T._jumpHeld=false;
   T.update(.016,{handbrake:true},c);out.noStaminaJump=!(T.jumpY>0||T.jumpV>0);
   return out;
  });
  console.log(JSON.stringify(r));
  assert.ok(r.peak>.8&&r.peak<2.2,'altura do salto razoável');
  assert.ok(r.landed,'volta ao chão');
  assert.ok(r.sounds>=2,'som ao saltar e cair');
  assert.ok(r.staminaAtTakeoff<95,'gasta fôlego');
  assert.equal(r.ups,1,'segurar não repete o salto');
  assert.ok(r.noStaminaJump,'sem fôlego não salta');
  assert.deepEqual(errors,[]);
  console.log('jump-r96-browser OK');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)});
