const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const fs=require('node:fs');
const path=require('node:path');
const three=process.env.THREE_LOCAL||process.env.DRIVER_THREE_DIR;
const validate=process.env.DRIVER_CITY_BASELINE!=='1';
const base=process.env.DRIVER_QA_URL||'http://127.0.0.1:4173/';
(async()=>{
 const browser=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try{
  const page=await browser.newPage({viewport:{width:960,height:600}});
  const errors=[],seen=new Map();
  page.on('pageerror',e=>errors.push(String(e)));
  page.on('response',res=>{
   const assetRoot=new URL('assets/',base).pathname;
   const resource=decodeURIComponent(new URL(res.url()).pathname);
   if(res.ok()&&resource.startsWith(assetRoot))
    seen.set(resource.slice(assetRoot.length),Number(res.headers()['content-length'])||0);
  });
  if(three){
   await page.route('**/three.min.js',r=>r.fulfill({path:path.join(three,'build/three.min.js'),contentType:'application/javascript'}));
   await page.route('**/GLTFLoader.js',r=>r.fulfill({path:path.join(three,'examples/js/loaders/GLTFLoader.js'),contentType:'application/javascript'}));
  }
  if(validate)await page.route('**/curb-chicago.ktx2',r=>r.abort());
  await page.route(/fonts\.googleapis|fonts\.gstatic|cdn\.tailwindcss/,r=>r.abort());
  await page.addInitScript(()=>{
   localStorage.setItem('driver2-menu-preferences-v1',JSON.stringify({models:false,scanlines:false,reducedMotion:true}));
   localStorage.setItem('driver2-graphics-v1',JSON.stringify({preset:'medio'}));
  });
  await page.goto(base,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.DriverBoot&&window.THREE);
  assert(await page.evaluate(()=>window.DriverBoot.start('ride')));
  await page.waitForFunction(()=>window.DriverBoot?.sessionReady&&window.DriverGame?.city?.ready,null,{timeout:120000});
  const report={cities:[],errors};
  for(const id of ['chicago','havana','vegas','rio']){
   if(id!=='chicago'){
    const requested=await page.evaluate(id=>window.DriverGame.requestCityChange(id),id);
    assert(requested);
    await page.waitForFunction(id=>window.DriverGame.currentCityKey===id&&window.DriverGame.city.ready,id,{timeout:120000});
   }
   if(validate){
    await page.waitForFunction(id=>{
     const state=window.DriverGame.city.driverSurfaceState;
     return state?.revision>= (id==='chicago'?4:1);
    },id,{timeout:45000});
   }
   report.cities.push(await page.evaluate(id=>{
    const game=window.DriverGame,city=game.city,camera=game.camera;
    const all=game.scene.children.filter(n=>n!==city.cityGroup&&!n.isLight);
    const visible=all.map(n=>n.visible);
    all.forEach(n=>{n.visible=false;});
    const frame=[],textures=new Set(),sectors=new Map(),categorical=new Set();
    let boundsPass=true,maxExtent=0,longPrimitives=0;
    const grab=()=>city.cityGroup.traverse(node=>{
     if(node.material?.map?.name)textures.add(node.material.map.name);
     if(node.userData.driverAtlasParts)categorical.add(node.name);
     if(!node.userData.driverSector)return;
     if(!sectors.has(node.name))sectors.set(node.name,0);
     sectors.set(node.name,sectors.get(node.name)+1);
     if(!node.geometry.boundingBox||!node.geometry.boundingSphere||!node.frustumCulled)boundsPass=false;
     const size=node.geometry.boundingBox.getSize(new THREE.Vector3());
     if(node.count>1)maxExtent=Math.max(maxExtent,size.x,size.z);
     if(node.userData.driverSector.startsWith('span-'))longPrimitives++;
    });
    for(const [x,y,z,lookX,lookZ] of [[-45,18,-132,60,20],[36,38,122,-86,8],[125,18,125,50,12],[-185,20,-80,-90,36]]){
     for(let i=0;i<8;i++)city.updateDistrictLOD(.05,{x,z},true);
     camera.position.set(x,y,z);
     camera.lookAt(lookX,2,lookZ);
     const context=game.renderer.getContext();
     const original=context.useProgram;
     let shaderCalls=0;
     context.useProgram=function(...args){shaderCalls++;return original.apply(this,args);};
     game.renderer.render(game.scene,camera);
     context.useProgram=original;
     frame.push({...game.renderer.info.render,shaderCalls});
    }
    grab();
    if(id==='chicago'&&typeof DriverSectorInstances!=='undefined'){
      if(typeof DriverBuildingFacadeR92.batchCrowns==='function'){
       let plannedRoofParts=0,batchedRoofParts=0,hasSharedRoadPaint=false;
       city.cityGroup.traverse(node=>{
        if(node.userData.staticCrown){
         const {width,height,depth}=node.parent.geometry.parameters;
         plannedRoofParts+=1+(width>5&&depth>5?(height>16?2:1):0);
         if(node.children.length)throw Error('roof details still drawn individually');
        }
        if(node.name==='r92-sector-crowns')batchedRoofParts+=node.count;
        if(node.name==='road-crosswalk-zebra')throw Error('duplicate standalone crosswalk');
        if(node.name==='driver2-road-paint'&&node.userData.crosswalkStripes>0)hasSharedRoadPaint=true;
       });
       if(!plannedRoofParts||plannedRoofParts!==batchedRoofParts)throw Error('roof detail lost during batching');
       if(!hasSharedRoadPaint)throw Error('crosswalks missing from road paint sectors');
      }
      const prop=city.destructibleProps.find(p=>p.type==='pole');
      const position=new THREE.Matrix4();
      prop.poleMesh.getMatrixAt(prop.instanceIndex,position);
      const original=position.clone();
      if(!DriverStreetFurniture.hidePole(prop))throw Error('post could not be hidden');
      prop.poleMesh.getMatrixAt(prop.instanceIndex,position);
      if(position.equals(original)||position.elements[13]!==-1000)throw Error('wrong light post slot');
      const originalSignal=new THREE.Color(),changedSignal=new THREE.Color();
      city.signalClock=0;city.refreshTrafficLights(true);
      const {mesh,index}=city.signalBulbSectors.slots[2];mesh.getColorAt(index,originalSignal);
      city.signalClock=11;city.refreshTrafficLights(true);mesh.getColorAt(index,changedSignal);
      if(originalSignal.equals(changedSignal))throw Error('signal did not switch');
      const fence=city.destructibleProps.find(p=>p.type==='fence'&&p.renderSlot);
      if(!fence||fence.mesh.parent)throw Error('fence is not batched');
      const fenceSlot=fence.renderSlot;
      const neighborIndex=fenceSlot.mesh.count>1?(fenceSlot.index+1)%fenceSlot.mesh.count:null;
      const neighbor=new THREE.Matrix4();
      if(neighborIndex!==null)fenceSlot.mesh.getMatrixAt(neighborIndex,neighbor);
      city.shatterProp(fence,20);
      fenceSlot.mesh.getMatrixAt(fenceSlot.index,position);
      if(position.elements[13]!==-1000)throw Error('fence slot was not hidden');
      if(neighborIndex!==null){
       fenceSlot.mesh.getMatrixAt(neighborIndex,position);
       if(!position.equals(neighbor))throw Error('adjacent fence was moved');
      }
      const road=city.cityGroup.getObjectByName('driver2-road-asphalt-chicago').material.map;
      const maxAniso=game.renderer.capabilities.getMaxAnisotropy();
      if(maxAniso>1){
       const state=game._dynRes;
       game._dynRes={...state,scale:game._graphicsQuality.minPixelRatio,lastFps:18};
       DriverGraphicsQuality.applyAnisotropy(game);
       if(road.anisotropy!==1)throw Error('anisotropy did not respond to pressure');
       game._dynRes={...state,lastFps:60};
       DriverGraphicsQuality.applyAnisotropy(game);
       if(road.anisotropy!==Math.min(maxAniso,game._graphicsQuality.aniso))
        throw Error('anisotropy did not recover');
       game._dynRes=state;
      }
    }
    all.forEach((n,i)=>{n.visible=visible[i];});
    return {id,frame,textures:[...textures].filter(n=>/asphalt-|sidewalk-chicago|curb-chicago|facades-chicago/.test(n)),
     atlasBatches:categorical.size,sectors:Object.fromEntries(sectors),boundsPass,maxExtent,longPrimitives};
   },id));
   console.log(JSON.stringify(report.cities.at(-1)));
  }
  await page.waitForTimeout(4500);
  report.assets=Object.fromEntries(seen);
  if(process.env.CITY_PERF_REPORT)fs.writeFileSync(process.env.CITY_PERF_REPORT,JSON.stringify(report,null,2));
  assert.deepEqual(errors,[]);
  if(validate){
   assert(report.cities.every(x=>x.boundsPass&&x.atlasBatches>0));
   assert(report.cities[0].textures.includes('curb-chicago.webp'),JSON.stringify(report.cities[0].textures));
   assert(report.cities[0].textures.some(n=>n.startsWith('facades-chicago.')));
   assert(report.cities.every(x=>x.textures.some(n=>n.endsWith('.ktx2')||n.endsWith('.webp'))));
   assert(report.cities.every(x=>x.maxExtent<530),JSON.stringify(report.cities.map(x=>[x.id,x.maxExtent])));
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
