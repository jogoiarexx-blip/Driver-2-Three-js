'use strict';
/**
 * R92 (CP02): validação MEDIDA, setor a setor, dos 54 setores PS1 de Chicago
 * dentro do jogo real (Chromium). Para cada setor amostra o quadrilátero
 * adaptado ao mundo e mede água, prédios, faixas, degraus de altura e
 * alcance por A* até o ponto de partida. Nenhum setor é "certificado":
 * isso exige teste humano (E4) e dispositivo real (E5).
 */
const {chromium}=require('playwright');
const fs=require('node:fs'),path=require('node:path');
const base=(process.env.DRIVER_QA_URL||'http://127.0.0.1:4173/').replace(/\/?$/,'/');
const out=process.argv[2]||path.join(process.cwd(),'qa-artifacts','r92','chicago-sector-validation.json');
fs.mkdirSync(path.dirname(out),{recursive:true});
const inv=JSON.parse(fs.readFileSync(path.join(__dirname,'..','chicago','sector-inventory-r30.json'),'utf8'));
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||undefined,
   args:['--use-gl=angle','--use-angle=swiftshader','--enable-webgl','--ignore-gpu-blocklist','--enable-unsafe-swiftshader']});
 const page=await browser.newPage({viewport:{width:960,height:540}});
 page.setDefaultTimeout(300000);
 if(process.env.THREE_LOCAL){await page.route(/cdnjs\.cloudflare\.com\/ajax\/libs\/three\.js\/r128\/three\.min\.js|cdn\.jsdelivr\.net\/npm\/three@0\.128\.0\/examples\/js\/loaders\/GLTFLoader\.js/,r=>r.fulfill({path:/GLTF/.test(r.request().url())?process.env.THREE_LOCAL+'/examples/js/loaders/GLTFLoader.js':process.env.THREE_LOCAL+'/build/three.min.js',contentType:'application/javascript'}));}
 await page.route(/fonts\.googleapis|fonts\.gstatic|cdn\.tailwindcss/,r=>r.abort());
 await page.addInitScript(()=>{
   localStorage.setItem('driver2-menu-preferences-v1',JSON.stringify({models:false,scanlines:false,reducedMotion:true}));
   localStorage.setItem('driver2-graphics-v1',JSON.stringify({preset:'baixo'}));});
 await page.goto(base,{waitUntil:'domcontentloaded',timeout:120000});
 await page.waitForFunction(()=>window.DriverBoot&&window.THREE);
 await page.evaluate(()=>window.DriverBoot.start('ride'));
 await page.waitForFunction(()=>window.DriverGame?.city?.ready&&window.DriverBoot.sessionReady);
 await page.evaluate(()=>window.DriverGame.requestCityChange('chicago'));
 await page.waitForFunction(()=>window.DriverGame.currentCityKey==='chicago'&&window.DriverGame.city.ready&&window.DriverBoot.sessionReady);
 const rows=await page.evaluate(sectors=>{
   const g=window.DriverGame,c=g.city,N=DriverPursuitNavigation,R=DriverRoadGeometry;
   const origin=g.getPlayerPosition();
   const B=c.worldBounds||{minX:-410,maxX:410,minZ:-410,maxZ:410};
   const extent=Math.min(N.LIMIT,Number(c.roadExtent)||N.LIMIT);
   const res=[];
   for(const s of sectors){
     const q=s.worldCorners,n=14;let tot=0,out=0,water=0,bld=0,road=0,road0=0;
     const pts=[];let cx=0,cz=0,cn=0;
     for(let i=0;i<n;i++)for(let j=0;j<n;j++){
       const u=(i+.5)/n,v=(j+.5)/n;
       const x=(1-v)*((1-u)*q[0].x+u*q[1].x)+v*((1-u)*q[3].x+u*q[2].x);
       const z=(1-v)*((1-u)*q[0].z+u*q[1].z)+v*((1-u)*q[3].z+u*q[2].z);
       tot++;
       if(x<B.minX||x>B.maxX||z<B.minZ||z>B.maxZ){out++;continue}
       if(c.isWaterAt?.(x,z)){water++;continue}
       if(c.isPointBlocked?.(x,z,.4,.3)){bld++;continue}
       if(R.inDrivingLane(x,z,0)){road++;const h=c.getGroundHeightAt(x,z,0,true);pts.push({x,z,h,i,j});cx+=x;cz+=z;cn++}
     }
     // degraus entre amostras vizinhas de via
     let maxStep=0,steps=0;
     const idx=new Map(pts.map(p=>[p.i+','+p.j,p]));
     for(const p of pts)for(const [di,dj] of [[1,0],[0,1]]){
       const o=idx.get((p.i+di)+','+(p.j+dj));if(!o)continue;
       const d=Math.abs(o.h-p.h);steps++;if(d>maxStep)maxStep=d;}
     let reach=null,goalSnap=null;
     if(cn){
       // ponto de via mais próximo do centróide
       let best=pts[0],bd=1e9;for(const p of pts){const d=Math.hypot(p.x-cx/cn,p.z-cz/cn);if(d<bd){bd=d;best=p}}
       goalSnap={x:+best.x.toFixed(1),z:+best.z.toFixed(1)};
       let plan=null;try{plan=N.plan(c,origin,best)}catch(e){plan=null}
       reach=!!plan;
     }
     const known=tot-out;
     res.push({id:s.id,samples:tot,outsideWorld:out,water,buildings:bld,laneSamples:road,
       laneFraction:known?+(road/known).toFixed(3):0,
       maxHeightStep:+maxStep.toFixed(2),heightPairs:steps,
       reachableByAStar:reach,goal:goalSnap});
   }
   return {origin:{x:origin.x,z:origin.z},extent,bounds:B,rows:res};
 },inv.sectors);
 await browser.close();
 const ext=rows.extent+80; // meia quadra de folga
 const classify=r=>r.outsideWorld===r.samples?'fora-do-mundo-jogavel':
   r.laneSamples===0?'sem-via-medida':
   r.reachableByAStar?(r.maxHeightStep>1.2?'via-ligada-com-degrau':'via-ligada'):'via-isolada';
 const sectors=rows.rows.map(r=>({...r,verdict:classify(r),certifiedForGameplay:false,
   pending:['teste humano E4','dispositivo real E5']}));
 const count={};for(const s of sectors)count[s.verdict]=(count[s.verdict]||0)+1;
 const report={format:'Driver2ChicagoSectorValidationR92',measuredIn:'Chromium + SwiftShader (lógica real do jogo)',
   origin:rows.origin,roadExtent:rows.extent,worldBounds:rows.bounds,sectors:sectors.length,sectorsCertifiedForGameplay:0,summary:count,sectorsDetail:sectors};
 fs.writeFileSync(out,JSON.stringify(report,null,1)+'\n');
 console.log(JSON.stringify({sectors:sectors.length,summary:count,out}));
})().catch(e=>{console.error(e);process.exit(1)});
