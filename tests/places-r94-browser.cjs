'use strict';
/** Navegador real (R94): fachadas, portas, interiores, balcão e trabalho por veículo (X). */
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
  const r=await page.evaluate(()=>{
   const g=DriverGame,ow=g.openWorld,c=g.city,out={};
   out.places=ow.places.length;out.expected=ow.expectedCount;
   out.types=[...new Set(ow.places.map(p=>p.type))].sort().join(',');
   out.withPlan=ow.places.filter(p=>p.plan).length;
   out.withRoom=ow.places.filter(p=>p.interior).length;
   // nenhuma placa/poste/sprite flutuante antigo
   out.sprites=ow.places.filter(p=>{let s=0;p.marker.traverse(o=>{if(o.isSprite)s++});return s}).length;
   // distintos: assinatura de geometria por tipo de imóvel
   const sig=p=>{let n=0,h=0;p.marker.traverse(o=>{if(o.isMesh){n++;h+=o.geometry.attributes.position.count}});return n+':'+h};
   const props=ow.places.filter(p=>p.kind==='property');
   out.propSigs=[...new Set(props.map(sig))].length;out.propCount=props.length;
   // Entrar por uma porta
   const pl=ow.places.find(p=>p.kind==='business'&&p.type==='hospital')||ow.places.find(p=>p.interior);
   out.testPlace=pl.id;out.modes=ow.places.map(p=>p.type+':'+(p.plan.lot?'lot':p.plan.mode)).join(' ');
   g.mode='on_foot';g.tanner.setVisible(true);
   g.tanner.setPosition(pl.out.x,c.getGroundHeightAt(pl.out.x,pl.out.z,0)||0,pl.out.z,0);
   ow.update(.2);
   out.doorPlaceNear=ow.doorPlace?.id===pl.id;
   const doorway=c.interiorAt(pl.out.x,pl.out.z);out.doorway=!!doorway&&doorway.id===pl.id;
   g.enterInterior(doorway);
   out.inside=g.interiorPlace?.id===pl.id;out.loaded=!!g.interiorPlace.r94Loaded;
   const room=g.interiorPlace.r94Group;
   const floor=room.getObjectByName('interior-floor-finish');
   const signs=room.getObjectByName('interior-wayfinding');
   const textures=[floor?.material.map,signs?.material.map].filter(Boolean);
   out.finishedRoom=textures.length===2&&textures.every(map=>map.isCanvasTexture);
   out.roomDraws=room.children.filter(object=>object.isMesh).length;
   out.disposedTextures=0;
   for(const map of textures)map.addEventListener('dispose',()=>out.disposedTextures++);
   // andar até o balcão
   const ct=g.interiorPlace.counter;
   g.tanner.setPosition(ct.x,0,ct.z-1.2,0);ow.update(.2);
   out.nearCounter=ow.nearPlace?.id===pl.id;
   out.blockedWall=c.isPointBlocked(pl.inside.x+11.2,pl.inside.z,.55,0);
   out.blockedMiddle=c.isPointBlocked(pl.inside.x,pl.inside.z-4,.55,0);
   // sair
   g.leaveInterior();
   out.left=!g.interiorPlace;out.unloaded=!pl.interior.r94Loaded;
   out.outsideBlocked=c.isPointBlocked(g.tanner.group.position.x,g.tanner.group.position.z,.55,0);
   // veículo de empresa e trabalho por X
   out.company=g.vehicles.filter(v=>v._companyPlace).map(v=>v.name);
   const taxi=g.vehicles.find(v=>v.isTaxi&&v._companyPlace)||g.vehicles.find(v=>DriverOpenWorld.isTaxi(v));
   out.taxiFound=!!taxi;
   if(taxi){
     taxi.missionParked=false;g.playerCar=taxi;g.mode='driving';
     out.vjobs=DriverOpenWorld.vehicleJobs(taxi).join(',');
     ow.openJobMenu();out.menu=ow.panel?.textContent.includes('Táxi')||!!ow.panel;
     const res=ow.startJob('taxi');out.start=res.ok?'ok':res.error;
     out.jobActive=ow.job?.type;
   }
   return out;
  });
  console.log(JSON.stringify(r));
  assert.ok(r.places>=8,'locais criados');
  assert.ok(r.withPlan===r.places,'todo local tem fachada real');
  assert.equal(r.sprites,0,'sem sprites/placas flutuantes');
  assert.ok(r.propSigs>=Math.min(2,r.propCount),'imóveis diferentes entre si');
  assert.ok(r.doorway&&r.inside&&r.loaded,'porta leva ao interior');
  assert.ok(r.finishedRoom,'piso texturizado e sinalização física');
  assert.ok(r.roomDraws<=4,'acabamentos mantêm os desenhos agrupados');
  assert.equal(r.disposedTextures,2,'as texturas são liberadas ao sair');
  assert.ok(r.nearCounter,'balcão atende');
  assert.ok(r.blockedWall,'parede sólida');
  assert.ok(r.left&&r.unloaded,'sair descarrega interior');
  assert.equal(r.outsideBlocked,false,'sai em ponto livre');
  assert.ok(r.taxiFound,'táxi existe');
  assert.ok(/taxi/.test(r.vjobs),'táxi oferece trabalho');
  assert.equal(r.jobActive,'taxi','X inicia corrida de táxi');
  assert.deepEqual(errors,[],'sem erros de página');
  console.log('places-r94-browser OK');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)});
