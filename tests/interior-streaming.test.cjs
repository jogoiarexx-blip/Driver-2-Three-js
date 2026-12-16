'use strict';
const test=require('node:test'), assert=require('node:assert/strict');
const fs=require('node:fs'), vm=require('node:vm');
const read=path=>fs.readFileSync(path,'utf8');
const load=(path,name)=>vm.runInNewContext(read(path)+'\n'+name,{});

test('Cadastrar e procurar uma porta não monta o interior nem cria objetos Three',()=>{
    const City=load('js/world/city-builder.js','CityBuilder');
    const Places=load('js/gameplay/driver-place-interiors-r94.js','DriverPlaceInteriorsR94');
    const city=Object.create(City.prototype);
    const home={id:'home',door:{x:0,z:4},inside:{x:1000,z:0}};
    city.interiors=[home];
    city.buildInteriorRooms();
    assert.equal(home.savePoint.z,4);
    assert.equal(home.exit.z,-8.8);
    Places.layout=()=>assert.fail('geração antecipada');
    const shop={id:'test',type:'loja',out:{x:40,z:8},door:{x:40,z:5}};
    Places.register(city,shop,1);
    assert.equal(city.interiorAt(40,5),shop.interior);
    assert.equal(shop.interior.counter.label,'Caixa');
    assert.equal(city.interiorShell,undefined);
    assert.equal(shop.interior.r94Group,undefined);
});

test('Somente a planta consultada é criada e ela preserva a abertura da porta',()=>{
    const City=load('js/world/city-builder.js','CityBuilder');
    const city=Object.create(City.prototype);
    const a={},b={};
    let builds=0;
    const build=()=>{builds++;return {doors:[{open:false}]};};
    for(const room of [a,b])city.deferInteriorPlan(room,'r83Blueprint',build);
    a.indoorDoors=[true];
    assert.equal(builds,0);
    assert.equal(a.r83Blueprint.doors[0].open,true);
    assert.equal(a.r83Blueprint,a.activePlan);
    assert.equal(builds,1);
    assert.equal(b.activePlan,undefined);
});

test('Cache de texturas mantém só as quatro mais recentes e reutiliza a imagem',()=>{
    const F=load('js/gameplay/driver-interior-finishes.js','DriverInteriorFinishes');
    const create=()=>({needsUpdate:false});
    const floor=F.cached('floor',create);
    for(const key of ['placa','casa','loja'])F.cached(key,create);
    assert.equal(F.cached('floor',()=>assert.fail('textura duplicada')),floor);
    assert(floor.needsUpdate);
    F.cached('hospital',create);
    assert.equal(F.recent.size,4);
    assert(!F.recent.has('placa'));
    assert(F.recent.has('floor'));
});
