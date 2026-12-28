'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
const LOD=vm.runInNewContext(
    read('js/world/district-lod.js')+'\nDriverDistrictLOD',{Math,Number,Error,Infinity}
);
const create=(opts={})=>new LOD({...opts,nearRadius:165,farRadius:230});
function add(lod,id,x,z){
    const far={visible:false};
    let constructed=0;
    const item=lod.register({id,x,z,far,buildNear:()=>{
        constructed++;
        return {visible:false};
    }});
    return {far,item,count:()=>constructed};
}
test('cidade distante usa silhueta sem criar detalhes',()=>{
    const lod=create(),a=add(lod,'a',0,0);
    assert.equal(a.far.visible,true);
    assert.equal(a.count(),0);
    assert.equal(lod.stats().far,1);
});
test('detalhes só são criados ao aproximar do bairro',()=>{
    const lod=create(),a=add(lod,'a',0,0);
    const result=lod.update({x:0,z:0});
    assert.equal(result.near,1);
    assert.equal(result.built,1);
    assert.equal(a.count(),1);
    assert.equal(a.far.visible,false);
    assert.equal(a.item.near.visible,true);
});
test('distância retorna para LOD leve, sem descartar cache de detalhes',()=>{
    const lod=create(),a=add(lod,'a',0,0);
    lod.update({x:0,z:0});
    lod.update({x:1000,z:1000});
    assert.equal(a.far.visible,true);
    assert.equal(a.item.near.visible,false);
    lod.update({x:0,z:0});
    assert.equal(a.count(),1);
    assert.equal(lod.stats().built,1);
});
test('histerese evita oscilação e piscadas nas fronteiras',()=>{
    const lod=create(),a=add(lod,'a',0,0);
    lod.update({x:0,z:0});
    for(const x of [249,265,245,270]) {
        const result=lod.update({x,z:0});
        assert.equal(result.near,1);
    }
    lod.update({x:320,z:0});
    assert.equal(lod.stats().near,0);
    lod.update({x:280,z:0});
    assert.equal(lod.stats().near,0);
    lod.update({x:240,z:0});
    assert.equal(lod.stats().near,1);
});
test('orçamento carrega no máximo um bairro novo por atualização',()=>{
    const lod=create({maxSwitches:1});
    add(lod,'far',140,0);
    const near=add(lod,'near',0,0);
    const first=lod.update({x:0,z:0});
    assert.equal(first.near,1);
    assert.equal(first.switched,1);
    assert.equal(near.item.level,'near');
    const second=lod.update({x:0,z:0});
    assert.equal(second.near,2);
    assert.equal(second.switched,1);
});
test('distância é até a borda do bairro, não apenas o centro',()=>{
    const lod=create(),a=add(lod,'a',0,0);
    assert.equal(lod.distance(a.item,{x:70,z:0}),0);
    assert.equal(lod.distance(a.item,{x:180,z:0}),100);
});
test('posição inválida preserva o estado do bairro',()=>{
    const lod=create();add(lod,'a',0,0);
    lod.update({x:NaN,z:0});
    lod.update(null);
    assert.equal(lod.stats().far,1);
});
test('falha ao criar detalhes mantém o cenário visível',()=>{
    const lod=create(),far={visible:true};
    lod.register({id:'bad',x:0,z:0,far,buildNear:()=>{throw Error('GPU')}});
    lod.update({x:0,z:0});
    assert.equal(far.visible,true);
    assert.equal(lod.stats().failed,1);
    assert.equal(lod.stats().near,0);
});
test('nova instância de cidade não herda cache de detalhes',()=>{
    const a=create();add(a,'a',0,0);a.update({x:0,z:0});
    const b=create();add(b,'a',0,0);
    assert.equal(a.stats().built,1);
    assert.equal(b.stats().built,0);
});
test('cidade mantém caixas de colisão independentemente de LOD',()=>{
    const city=read('js/world/city-builder.js');
    assert.match(city,/this\.districtBuildings\.push\(building\)/);
    assert.match(city,/this\.buildingBoxes\.push\(\{/);
    assert.match(city,/buildDistrictRepresentations\(sidewalkPositions,sidewalkMat\)/);
    assert.match(city,/new THREE\.InstancedMesh\(chunk\.geometry/);
    assert.match(city,/DriverDistrictVisibility\.makeGeometry\(chunk\.buildings\)/);
    assert.match(city,/this\.districtLOD=new DriverDistrictLOD/);
    assert.match(city,/this\.districtLOD\.update\(focus,\{force,elapsed\}\)/);
});
test('detalhes arquitetônicos só entram nas malhas de perto',()=>{
    const city=read('js/world/city-builder.js');
    const urban=read('js/world/urban-districts.js');
    assert.match(city,/UrbanDistricts\.decorate\(this,legacyBuildings,group\)/);
    assert.match(urban,/parent\.add\(mesh\)/);
    assert.match(city,/this\.districtMaterialCache\.get\(palette\)/);
});
test('pré-aquecimento compila os shaders dos bairros próximos antes de mostrar jogo',()=>{
    const boot=read('js/ui/driver-boot-flow.js');
    const warm=boot.indexOf('game.city.updateDistrictLOD(0,game.getPlayerPosition(),true)');
    const shader=boot.indexOf('game.renderer.compile(game.scene,game.camera)');
    assert.ok(warm>0 && warm<shader);
});
test('módulo de LOD carrega antes do construtor de cidades',()=>{
    const html=read('index.html');
    const lod=html.indexOf('js/world/district-lod.js');
    const city=html.indexOf('js/world/city-builder.js');
    assert.ok(lod>0 && lod<city);
    assert.match(html,/id="district-lod-status"/);
});

test('CP104 protege bairros ativos, preserva retornos curtos e libera um por ciclo',()=>{
    const freed=[];
    const lod=create({cacheLimit:1,graceSeconds:6,maxSwitches:8,
        releaseNear:(group,entry)=>{
            assert.equal(group.visible,false);
            assert.equal(entry.far.visible,true);
            freed.push(entry.id);
        }});
    const a=add(lod,'a',-80,0),b=add(lod,'b',0,0),c=add(lod,'c',80,0);
    const active=add(lod,'active',1100,0);
    const home={x:0,z:0},away={x:1100,z:0};
    lod.update(home);
    lod.update(away);
    assert.equal(lod.update(away,{elapsed:5}).cached,3);
    lod.update(home);
    assert.equal(a.count(),1);
    lod.update(away);
    lod.update(away,{elapsed:7,force:true});
    assert.deepEqual(freed,[]);
    assert.equal(lod.update(away).evicted,1);
    assert.deepEqual(freed,['a']);
    assert.equal(a.item.near,null);
    assert.equal(lod.update(away).resident,2);
    assert.equal(lod.update(away).cached,1);
    assert.deepEqual(freed,['a','b']);
    assert(active.item.near.visible);
    lod.update(home);
    assert.equal(a.count(),2);
    assert.equal(b.count(),2);
    assert.equal(c.count(),1);
    assert.equal(a.item.far.visible,false);
    assert.equal(lod.stats().failed,0);
});

test('CP104 falha na reconstrução mantém silhueta e não toca na colisão',()=>{
    const lod=create({cacheLimit:0,graceSeconds:0,releaseNear:()=>true});
    const a=add(lod,'a',0,0);
    lod.update({x:0,z:0});
    lod.update({x:800,z:0});
    assert.equal(a.item.near,null);
    a.item.buildNear=()=>{throw Error('no detail')};
    const result=lod.update({x:0,z:0});
    assert.equal(result.failed,1);
    assert.equal(result.resident,0);
    assert(a.far.visible);
});

test('CP104 libera instâncias e janelas em 20 viagens sem destruir atlas e silhuetas',
    {skip:!process.env.THREE_R128},()=>{
    const THREE=require(process.env.THREE_R128);
    const {CityBuilder,Night,GPU}=vm.runInNewContext([
        'js/engine/gpu-resources.js','js/render/driver-sector-instances.js',
        'js/render/chicago-night-lights.js','js/world/city-builder.js'
    ].map(read).join('\n')+'\n;({CityBuilder,Night:DriverChicagoNightLights,GPU:GPUResourceUtils})',{THREE});
    const city=Object.create(CityBuilder.prototype);
    const atlas=new THREE.Texture(),shared=new THREE.MeshLambertMaterial({map:atlas});
    const geometry=new THREE.BoxGeometry(38,1,38);
    Object.assign(city,{cityGroup:new THREE.Group(),preset:{id:'chicago'},
        districtTextureCache:new Map([['atlas',atlas]]),
        districtMaterialCache:new Map([['shared',shared]]),buildingBoxes:[{minX:1}]});
    const far=new THREE.InstancedMesh(geometry,shared,1);
    city.cityGroup.add(far);
    const disposed={};
    function track(object,key){
        object.addEventListener('dispose',()=>{disposed[key]=(disposed[key]||0)+1;});
    }
    track(geometry,'geometry');track(shared,'shared');track(atlas,'atlas');
    const lod=create({cacheLimit:0,graceSeconds:0,
        releaseNear:(g,e)=>city.releaseDistrictDetail(g,e)});
    const entry=lod.register({id:'district',x:0,z:0,far,buildNear(){
        const group=new THREE.Group();
        const base=new THREE.InstancedMesh(geometry,shared,1);
        track(base,'instances');
        group.add(base);
        const local=new THREE.BoxGeometry(),mat=new THREE.MeshBasicMaterial({map:atlas});
        group.add(new THREE.Mesh(local,mat),new THREE.Mesh(local,mat));
        track(local,'local');track(mat,'mat');
        Night.decorateWindows(city,[{x:0,z:0,planned:true,kind:'tower',height:55,width:20,depth:20}],group);
        city.cityGroup.add(group);
        return group;
    }});
    for(let i=1;i<=20;i++){
        lod.update({x:0,z:0});
        const state=city.chicagoNightState;
        assert(state.windows>0 && state.windowMeshes.length>0);
        if(i===1)for(const mat of state.materials)track(mat,'night');
        Night.update(city,1,true);
        lod.update({x:1100,z:0});
        assert.equal(entry.near,null);
        assert.equal(state.windowMeshes.length,0);
        assert.equal(state.windows,0);
        assert.equal(city.cityGroup.children.length,1);
        assert.equal(city.buildingBoxes.length,1);
        assert.deepEqual(disposed,{instances:i,local:i,mat:i});
    }
    GPU.disposeSubtree(city.cityGroup,{extraMaterials:city.districtSharedMaterials(),
        extraTextures:city.districtTextureCache.values()});
    assert.deepEqual(disposed,{instances:20,local:20,mat:20,geometry:1,shared:1,atlas:1,night:2});
});
