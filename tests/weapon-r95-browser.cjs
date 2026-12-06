'use strict';
/** Navegador real (R95): sacar, atirar, recarregar, guardar; sons de passo e interior. */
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
  await page.waitForFunction(()=>{
   const game=window.DriverGame;
   return game?.city?.ready&&window.DriverBoot.sessionReady&&game.weaponR95&&
    game.openWorld?.places.some(place=>place.interior&&place.out);
  });
  const r=await page.evaluate(async()=>{
   const g=DriverGame,W=g.weaponR95,T=g.tanner,c=g.city,out={};
   const calls={};for(const k of ['playGunshot','playGunDraw','playGunReload','playFootstep','playShopBell','setRoomTone','playGunDryFire'])
     {const f=g.audio[k];g.audio[k]=function(...a){calls[k]=(calls[k]||0)+1;return f?.apply(this,a)}}
   g.mode='on_foot';T.setVisible(true);T.setPosition(0,0,-20,0);g.felony=0;
   out.startHolstered=!W.drawn;
   out.drew=W.toggle();out.drawn=W.drawn;
   W.update(.5);out.cooldownDone=W.drawLeft<=0;
   out.pistolKey=W.parentKey;
   const m0=W.mag,f0=g.felony;
   out.fired=W.fire();out.magAfter=[m0,W.mag];out.felonyUp=g.felony>f0;
   out.noRapid=W.fire()===false;                       // cooldown
   W.update(.4);
   // esvazia o carregador e recarrega
   while(W.mag>0){W.cooldown=0;W.fire();}
   out.dry=(W.cooldown=0,W.fire());W.update(2);
   out.reloaded=W.mag;out.reserve=W.reserve;
   // passos
   T.setPosition(0,0,-20,0);W.update(.016);
   for(let i=0;i<30;i++){T.group.position.z+=.5;W.update(.016);}
   out.steps=calls.playFootstep||0;
   // guardar
   W.toggle();out.holstered=!W.drawn;
   // sacar e entrar no local: guarda automaticamente, sem permitir sacar lá dentro
   W.toggle();
   const pl=g.openWorld.places.find(p=>p.interior&&p.out);
   T.setPosition(pl.out.x,0,pl.out.z,0);
   g.enterInterior(g.city.interiorAt(pl.out.x,pl.out.z));
   out.autoHolster=!W.drawn;out.noDrawInside=W.toggle()===false&&!W.drawn;
   out.bell=calls.playShopBell;out.room=calls.setRoomTone;
   g.leaveInterior();
   // veículo: guarda
   g.mode='on_foot';W.toggle();out.drawAgain=W.drawn;
   g.mode='driving';W.update(.016);out.holsterInCar=!W.drawn;
   out.calls=calls;
   // Vozes dos pedestres: legenda ao conversar e ao ouvir um tiro
   const V=g.pedVoicesR95;out.hasVoices=!!V;
   const ped=g.pedManager.pedestrians.find(p=>(p.mesh||p.group)&&(p.mesh||p.group).visible!==false);
   if(ped){const q=(ped.mesh||ped.group).position;g.mode='on_foot';T.setPosition(q.x+1.5,0,q.z,0);
     g.weaponR95.holster(true);V.speaking=false;out.talked=V.talk();
     out.caption=document.getElementById('hud-r95-ped-voice')?.textContent||'';
     V.speaking=false;g.weaponR95.drawn=true;g.weaponR95.drawLeft=0;g.weaponR95.cooldown=0;g.weaponR95.mag=5;
     g.weaponR95.fire();out.alarmed=!!ped.alarmed;g.weaponR95.drawn=false;}
   // Nome do bairro na tela (sem placas no mundo)
   g.mode='on_foot';g.tanner.setPosition(-156,0,-72,0);g.districtBannerR95.update(performance.now());
   out.banner=document.getElementById('hud-r95-district')?.textContent;
   out.worldSigns=g.city.cityGroup.children.filter(o=>/^chicago-sign-/.test(o.name||'')).length;
   const pst=g.openWorld.places.find(p=>p.type==='posto');
   out.postoBuilding=!!pst.collider&&!!pst.plan.lot;
   out.oficinaBuilding=!!g.openWorld.places.find(p=>p.type==='oficina')?.collider;
   out.lojaBuilding=!!g.openWorld.places.find(p=>p.type==='loja')?.collider;
   return out;
  });
  console.log(JSON.stringify(r));
  assert.ok(r.startHolstered&&r.drew&&r.drawn&&r.cooldownDone,'saca');
  assert.ok(r.fired&&r.magAfter[1]===r.magAfter[0]-1,'atira e gasta munição');
  assert.ok(r.felonyUp,'tiro gera procurado');
  assert.ok(r.noRapid,'cadência limitada');
  assert.equal(r.dry,false,'sem munição não atira');
  assert.equal(r.reloaded,12,'recarrega');
  assert.ok(r.steps>=5,'passos tocam');
  assert.ok(r.holstered,'guarda');
  assert.ok(r.autoHolster&&r.noDrawInside,'dentro do local a arma fica guardada');
  assert.ok(r.bell>=1&&r.room>=1,'sons do interior');
  assert.ok(r.drawAgain&&r.holsterInCar,'guarda ao entrar no veículo');
  assert.ok(r.hasVoices,'módulo de vozes');
  if(r.talked!==undefined){assert.ok(r.talked&&/🗣/.test(r.caption),'pedestre responde com legenda');assert.ok(r.alarmed,'tiro assusta o pedestre');}
  assert.equal(r.banner,'GREEKTOWN','nome do bairro na tela');
  assert.equal(r.worldSigns,0);
  assert.ok(r.postoBuilding&&r.oficinaBuilding&&r.lojaBuilding,'posto, oficina e loja são edifícios reais');
  assert.deepEqual(errors,[],'sem erros de página');
  console.log('weapon-r95-browser OK');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)});
