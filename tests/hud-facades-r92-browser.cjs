'use strict';
/** Navegador real (R92): HUD (bússola, dicas, alertas) e fachadas dos prédios-caixa. */
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const dir=path.join(process.cwd(),'qa-artifacts','r92');fs.mkdirSync(dir,{recursive:true});
const base=(process.env.DRIVER_QA_URL||'http://127.0.0.1:4173/').replace(/\/?$/,'/');
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||undefined,
   args:['--use-gl=angle','--use-angle=swiftshader','--enable-webgl','--ignore-gpu-blocklist','--enable-unsafe-swiftshader']});
 const page=await browser.newPage({viewport:{width:1280,height:640}});
 page.setDefaultTimeout(300000);
 const errors=[];page.on('pageerror',e=>errors.push(String(e).slice(0,300)));
 if(process.env.THREE_LOCAL){await page.route(/cdnjs\.cloudflare\.com\/ajax\/libs\/three\.js\/r128\/three\.min\.js|cdn\.jsdelivr\.net\/npm\/three@0\.128\.0\/examples\/js\/loaders\/GLTFLoader\.js/,r=>r.fulfill({path:/GLTF/.test(r.request().url())?process.env.THREE_LOCAL+'/examples/js/loaders/GLTFLoader.js':process.env.THREE_LOCAL+'/build/three.min.js',contentType:'application/javascript'}));}
 await page.route(/fonts\.googleapis|fonts\.gstatic|cdn\.tailwindcss/,r=>r.abort());
 await page.addInitScript(()=>{
   localStorage.setItem('driver2-menu-preferences-v1',JSON.stringify({models:false,scanlines:false,reducedMotion:true}));
   localStorage.setItem('driver2-graphics-v1',JSON.stringify({preset:'medio'}));});
 try{
  await page.goto(base,{waitUntil:'domcontentloaded',timeout:120000});
  await page.waitForFunction(()=>window.DriverBoot&&window.THREE);
  await page.evaluate(()=>window.DriverBoot.start('ride'));
  await page.waitForFunction(()=>window.DriverGame?.city?.ready&&window.DriverBoot.sessionReady);
  // --- Fachadas: nenhum prédio-caixa R48/R50/R52/R6 sem textura, colisores iguais
  const fac=await page.evaluate(()=>{
    const g=DriverGame,res={dressed:0,plain:0,boxes:g.city.buildingBoxes.length,crown:0};
    g.scene.traverse(o=>{
      if(!o.isMesh||!/(r48|r50)-local-building|r52-neighborhood-shop|goose-island-r6-industrial/.test(o.name))return;
      const mats=Array.isArray(o.material)?o.material:[o.material];
      if(o.userData.facadeR92&&mats[0].map)res.dressed++;else res.plain++;
      if(o.children.some(c=>c.name==='r92-crown'))res.crown++;
    });
    res.sears=[];g.scene.traverse(o=>{if(o.name==='r92-sears-shaft')res.sears.push(!!o.material[0].map)});
    return res});
  console.log(JSON.stringify(fac));
  assert.ok(fac.dressed>=20,'prédios vestidos: '+fac.dressed);
  assert.equal(fac.plain,0,'nenhuma caixa lisa restante');
  assert.equal(fac.sears.length,9,'9 hastes da Sears com fachada');
  assert.ok(fac.sears.every(Boolean));
  // --- HUD: bússola aponta para o destino, dicas e alerta de combustível
  const hud=await page.evaluate(async()=>{
    const g=DriverGame,ow=g.openWorld,p=g.getPlayerPosition();
    ow.setWaypoint({x:p.x+200,z:p.z+0,name:'Teste'});
    g.hudR92.last=0;g.hudR92.update(performance.now());
    const c=document.getElementById('hud-r92-compass');
    const out={on:c.classList.contains('on'),dist:document.getElementById('hud-r92-dist').textContent,
      arrow:document.getElementById('hud-r92-arrow').style.transform,
      hints:document.getElementById('hud-r92-hints').textContent};
    ow.economy.state.fuel=5;g.hudR92.last=0;g.hudR92.update(performance.now()+1000);
    out.alert=document.getElementById('hud-r92-alert').textContent;
    ow.economy.state.fuel=100;
    return out});
  console.log(JSON.stringify(hud));
  assert.ok(hud.on&&/m$/.test(hud.dist),'bússola ligada com distância');
  assert.ok(/Mapa/.test(hud.hints)&&/Comércio/.test(hud.hints));
  assert.ok(/COMBUST/.test(hud.alert),'alerta de combustível baixo');
  await page.waitForTimeout(500);
  await page.screenshot({path:path.join(dir,'hud-r92.png')});
  assert.deepEqual(errors,[]);
  console.log('R92 HUD+fachadas OK');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)});
