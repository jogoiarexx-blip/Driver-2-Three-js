'use strict';
/**
 * R99 — Sonda de estresse: em cada cidade, alterna carro/a pé, aplica entradas
 * pseudoaleatórias determinísticas e procura erros de página, posições NaN,
 * posições fora do mundo e vazamento de objetos na cena.
 * Uso: node tools/stress-r99.cjs [--seconds 10] [--cities chicago,havana,vegas,rio]
 */
const {chromium}=require('playwright');
const fs=require('node:fs');
const arg=(k,d)=>{const i=process.argv.indexOf('--'+k);return i>0?process.argv[i+1]:d;};
const secs=+arg('seconds',10),cities=arg('cities','chicago,havana,vegas,rio').split(',');
const base=(process.env.DRIVER_QA_URL||'http://127.0.0.1:4173/').replace(/\/?$/,'/');
(async()=>{
 const browser=await chromium.launch({headless:true,args:['--use-gl=angle','--use-angle=swiftshader','--enable-webgl','--ignore-gpu-blocklist','--enable-unsafe-swiftshader']});
 const page=await browser.newPage({viewport:{width:800,height:450}});
 page.setDefaultTimeout(240000);
 const errors=[];page.on('pageerror',e=>errors.push(String(e).slice(0,240)));
 page.on('console',m=>{if(m.type()==='error')errors.push('console: '+m.text().slice(0,200));});
 if(process.env.THREE_LOCAL)await page.route(/cdnjs\.cloudflare\.com\/ajax\/libs\/three\.js\/r128\/three\.min\.js|cdn\.jsdelivr\.net\/npm\/three@0\.128\.0\/examples\/js\/loaders\/GLTFLoader\.js/,r=>r.fulfill({path:/GLTF/.test(r.request().url())?process.env.THREE_LOCAL+'/examples/js/loaders/GLTFLoader.js':process.env.THREE_LOCAL+'/build/three.min.js',contentType:'application/javascript'}));
 await page.route(/fonts\.googleapis|fonts\.gstatic|cdn\.tailwindcss/,r=>r.abort());
 await page.addInitScript(()=>{
   localStorage.setItem('driver2-menu-preferences-v1',JSON.stringify({models:false,scanlines:false,reducedMotion:true}));
   localStorage.setItem('driver2-graphics-v1',JSON.stringify({preset:'muito_baixo'}));});
 const report={at:new Date().toISOString(),secs,cities:{}};
 try{
  await page.goto(base,{waitUntil:'domcontentloaded',timeout:120000});
  await page.waitForFunction(()=>window.DriverBoot&&window.THREE);
  await page.evaluate(()=>window.DriverBoot.start('ride'));
  await page.waitForFunction(()=>window.DriverGame?.city?.ready&&window.DriverGame.playerCar&&window.DriverBoot.sessionReady);
  for(const city of cities){
   if(city!==(await page.evaluate(()=>DriverGame.currentCityKey))){
     await page.evaluate(c=>DriverGame.requestCityChange(c),city);
     await page.waitForFunction(c=>DriverGame.currentCityKey===c&&DriverGame.city.ready&&DriverBoot.sessionReady,city);
   }
   const e0=errors.length;
   const r=await page.evaluate(async secs=>{
     const g=DriverGame;let seed=12345;
     const rnd=()=>{seed=(seed*1103515245+12345)&0x7fffffff;return seed/0x7fffffff;};
     const keys=['up','down','left','right','handbrake','sprint','jump'];
     const out={bad:[],modes:{},maxObjs:0,minObjs:1e9,steps:0};
     const t0=performance.now();let last=t0,toggle=t0;
     await new Promise(res=>{
       function f(now){
         if(now-last>400){last=now;
           for(const k of keys)if(k in g.input)g.input[k]=rnd()<(k==='up'?.7:.25);
         }
         if(now-toggle>2500){toggle=now;try{g.toggleVehicleEnterExit?.();}catch(e){out.bad.push('toggle:'+e.message)}}
         const p=g.getPlayerPosition?.();
         if(!p||![p.x,p.z].every(Number.isFinite)||Math.abs(p.x)>6000||Math.abs(p.z)>6000)out.bad.push('pos:'+JSON.stringify(p));
         out.modes[g.mode]=(out.modes[g.mode]||0)+1;
         let n=0;g.scene.traverse(()=>n++);out.maxObjs=Math.max(out.maxObjs,n);out.minObjs=Math.min(out.minObjs,n);
         out.steps++;
         if(now-t0<secs*1000)requestAnimationFrame(f);else res();
       }
       requestAnimationFrame(f);
     });
     for(const k of keys)if(k in g.input)g.input[k]=false;
     return out;
   },secs);
   r.bad=[...new Set(r.bad)].slice(0,5);
   r.errors=errors.slice(e0);
   report.cities[city]=r;
   console.log(city,JSON.stringify(r).slice(0,400));
  }
 }finally{await browser.close();}
 fs.mkdirSync('qa-artifacts/perf',{recursive:true});
 fs.writeFileSync('qa-artifacts/perf/stress-r99.json',JSON.stringify(report,null,1));
 const fail=Object.values(report.cities).some(c=>c.bad.length||c.errors.length);
 console.log(fail?'STRESS FAIL':'STRESS OK');process.exit(fail?1:0);
})().catch(e=>{console.error(e);process.exit(1);});
