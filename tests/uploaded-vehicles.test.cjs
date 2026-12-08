'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const read=p=>fs.readFileSync(p,'utf8');
const source=read('js/assets/uploaded-vehicles.js');
const Roster=vm.runInNewContext(source+';DriverUploadedVehicles');
test('todos os veículos enviados possuem GLB local válido',()=>{
 assert.equal(Object.keys(Roster.DEFINITIONS).length,6);
 for(const [id,definition] of Object.entries(Roster.DEFINITIONS)){
  const filename=decodeURIComponent(definition.url.slice(2));
  // Todos os GLBs, incluindo o ônibus escolar, são obrigatórios agora.
  const bytes=fs.readFileSync(filename);
  assert.equal(bytes.toString('ascii',0,4),'glTF');assert.equal(bytes.readUInt32LE(8),bytes.length);
  const gltf=JSON.parse(bytes.subarray(20,20+bytes.readUInt32LE(12)).toString());assert(gltf.meshes.length>0);
 }
});
test('ônibus escolar usa o GLB enviado na vaga do ônibus original',()=>{
 assert.equal(Roster.DEFINITIONS['school-bus'].url,'./assets/vehicles/onibus%20escolar.glb');
 assert.equal(Roster.DEFINITIONS['school-bus'].bodyStyle,'bus');
 const engine=read('js/engine/driver2-game-engine.js');
 const vehicle=read('js/vehicles/driver-vehicle.js');
 assert.match(engine,/name: 'ÔNIBUS ESCOLAR'.*uploadedModel:'school-bus'/);
 assert.match(engine,/uploadedModel: c\.uploadedModel \|\| null/);
 assert.match(vehicle,/const bus=this\.bodyStyle==='bus'/);
 assert.match(vehicle,/if\(bus\)modelScene\.scale\.set\(sx,sy,sz\)/);
 const physics=vm.runInNewContext(read('js/physics/vehicle-collisions.js')+';DriverVehicleCollisions');
 assert.equal(physics.dimensions({bodyStyle:'bus'}).length,8);
 assert.equal(physics.dimensions({bodyStyle:'bus'}).width,2.72);
 assert.equal(Roster.DEFINITIONS['school-bus'].z,undefined,'ônibus não cria uma segunda frota estacionada');
});
test('GLB binário do ônibus tem malha, textura e eixos esperados',()=>{
 const data=fs.readFileSync('assets/vehicles/onibus escolar.glb');
 assert.equal(data.toString('ascii',0,4),'glTF');
 assert.equal(data.readUInt32LE(8),data.length);
 const gltf=JSON.parse(data.subarray(20,20+data.readUInt32LE(12)).toString());
 assert(gltf.meshes.length>0);assert(gltf.images.length>0);
 assert.equal(gltf.animations?.length||0,0,'sem animações intrínsecas: física comanda o movimento');
 const accessor=gltf.accessors?.[gltf.meshes[0].primitives[0].attributes.POSITION];
 assert(accessor?.min&&accessor?.max,'arquivo precisa de bounds na malha');
 const extent=accessor.max.map((v,i)=>v-accessor.min[i]);
 assert(extent[0]>extent[1]&&extent[0]>extent[2],
  'comprimento do ônibus está no eixo X, portanto requer rotação de 90°');
});
test('carregamento é serial, único por modelo e preserva fallback quando falha',async()=>{
 const callbacks=[],requests=[];
 const Type=vm.runInNewContext(source+';DriverUploadedVehicles',{THREE:{GLTFLoader:class{load(url,ok,_progress,fail){requests.push(url);callbacks.push({ok,fail});}}}});
 const roster=new Type({},{}),root={traverse(){}};
 const first=roster.getTemplate('pickup-new'),same=roster.getTemplate('pickup-new'),second=roster.getTemplate('pickup-old');
 assert.equal(first,same);await Promise.resolve();assert.equal(requests.length,1);
 callbacks[0].ok({scene:root});assert.equal(await first,root);await Promise.resolve();assert.equal(requests.length,2);
 callbacks[1].fail();assert.equal(await second,null);assert.equal(roster.states['pickup-old'],'missing');
});
test('download prioriza GLB compactado e recupera pelo original em caso de erro',()=>{
 const requests=[];
 const decoder={supported:true};
 const Type=vm.runInNewContext(source+';DriverUploadedVehicles',{
  MeshoptDecoder:decoder,THREE:{GLTFLoader:class{
   setMeshoptDecoder(value){assert.equal(value,decoder);}
   load(url,ok,_progress,fail){requests.push({url,ok,fail});}
  }}
 });
 const url='./assets/vehicles/caminhonete%20velha.glb';
 const ready=()=>{}, failed=()=>{};
 Type.loadRepositoryGLB(url,ready,undefined,failed);
 assert.equal(requests[0].url,'./assets/vehicles/packed/caminhonete%20velha.glb');
 requests[0].fail(new Error('GLB compactado indisponível'));
 assert.equal(requests.length,2);
 assert.equal(requests[1].url,url);
 assert.equal(requests[1].ok,ready);
 assert.equal(requests[1].fail,failed);
});
test('GLBs enviados surgem no tráfego normal, sem vagas especiais ou duplicação',()=>{
 const Type=vm.runInNewContext(source+';DriverUploadedVehicles',{DriverVehicle:class{constructor(_scene,config){Object.assign(this,config);}}});
 const engine={scene:{},vehicles:[{x:100,z:100}],city:{isWaterAt:()=>false,isPointBlocked:()=>false}};
 const added=Type.spawn(engine);
 assert.equal(engine.vehicles.length,5);
 assert.equal(engine.vehicles[0].x,100);
 assert.equal(added.length,4);
 assert.deepEqual(Array.from(new Set(added.map(v=>v.uploadedModel))).sort(),
  ['cargo-van','motorcycle','pickup-new','pickup-old'].sort());
 assert(added.every(v=>v.missionParked===false&&v.uploadedTraffic===true&&
    !v.isSecret&&!v.isPolice));
 Type.spawn(engine);assert.equal(engine.vehicles.length,5);
 const wet={...engine,vehicles:[],city:{isWaterAt:()=>true,isPointBlocked:()=>false}};
 assert.equal(Type.spawn(wet).length,0);
});
test('moto tem massa e colisão próprias e mantém identidade na garagem',()=>{
 const Collisions=vm.runInNewContext(read('js/physics/vehicle-collisions.js')+';DriverVehicleCollisions');
 const Physics=vm.runInNewContext(read('js/physics/arcade-dynamics.js')+';DriverArcadePhysics');
 const Garage=vm.runInNewContext(read('js/gameplay/tanner-garage.js')+';DriverTannerGarage');
 const bike={bodyStyle:'motorcycle',uploadedModel:'motorcycle',name:'MOTO',color:123};
 assert.equal(Collisions.dimensions(bike).width,1.05);assert.equal(Physics.mass(bike),280);
 const garage=new Garage({getItem(){return null},setItem(){}});assert(garage.store(bike));
 assert.equal(garage.take(0).uploadedModel,'motorcycle');
 for(const id of ['pickup-new','pickup-old','cargo-van','school-bus'])assert.equal(Garage.sanitize({...bike,bodyStyle:id==='school-bus'?'bus':'truck',uploadedModel:id}).uploadedModel,id);
 assert.equal(Garage.sanitize({...bike,uploadedModel:'arbitrary.glb'}).uploadedModel,null);
});
test('download tardio não sobrescreve importação manual nem veículo removido',async()=>{
 const vehicle={uploadedModel:'pickup-new',root:{parent:{}},applyCC0Model(){throw Error('must not replace personal model');}};
 const engine={vehicles:[vehicle]},roster=new Roster(engine,{enabled:true});
 let resolve;roster.getTemplate=()=>new Promise(r=>{resolve=r;});
 roster.decorate(vehicle);vehicle._userCustomModel=true;resolve({});await Promise.resolve();
 assert.equal(vehicle._userCustomModel,true);assert.equal(vehicle._uploadedCustomModel,undefined);
 vehicle._userCustomModel=false;roster.decorate(vehicle);engine.vehicles=[];resolve({});await Promise.resolve();
 assert.equal(vehicle._uploadedCustomModel,undefined);
});
test('barco em download não aparece em outra cidade após reset do mesmo CityBuilder',async()=>{
 const city={preset:{id:'chicago'},cityGroup:{parent:{}}},roster=new Roster({city},{enabled:true});
 let resolve;roster.getTemplate=()=>new Promise(r=>{resolve=r;});roster.attachBoat();
 city.preset={id:'havana'};resolve({});await Promise.resolve();assert.equal(roster.boat,null);
});
