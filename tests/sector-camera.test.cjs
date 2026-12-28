'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const source=p=>fs.readFileSync(require.resolve('../js/'+p+'.js'),'utf8');
const code=source('render/driver-sector-instances')+'\n'+source('world/district-visibility')+
    '\n({DriverSectorVisibility,DriverSectorInstances})';
const {DriverSectorVisibility:V}=vm.runInNewContext(code);
const eye={x:0,y:3,z:0};
const box=(x,y,z)=>({min:{x:x-1,y:y-1,z:z-1},max:{x:x+1,y:y+1,z:z+1}});
for(const sign of [-1,1])test('full coverage required, direction '+sign,()=>{
    const face={axis:'z',across:'x',delta:10*sign,left:-4,right:4,bottom:-2,top:8};
    const covered=(x,y,z)=>V.covered(box(x,y,z*sign),face,eye);
    assert(covered(0,3,20));
    assert(!covered(0,3,10));
    assert(!covered(0,3,-20));
    assert(!covered(7,3,20));
    assert(!covered(0,18,20));
    assert(!covered(0,0,20));
});

// THREE_R128 can point at the unmodified three@0.128.0/build/three.js.
test('r128 camera, sector bounds, LOD, shadows and restoration',
    {skip:!process.env.THREE_R128},()=>{
    const T=require(process.env.THREE_R128);
    assert.equal(T.REVISION,'128');
    const {DriverSectorVisibility,DriverSectorInstances}=vm.runInNewContext(code,{THREE:T});
    const camera=new T.PerspectiveCamera(65,1,.1,200);
    camera.position.y=3;
    const cityGroup=new T.Group(),near=new T.Group(),scene=new T.Scene();
    scene.add(cityGroup);
    cityGroup.add(near);
    const facade=new T.Mesh(new T.BoxGeometry(12,20,10),new T.MeshBasicMaterial());
    facade.geometry.translate(0,10.35,-15);
    facade.name='district-facades-test';
    facade.userData.driverAtlasParts=1;
    near.add(facade);
    const city={cityGroup,districtLOD:{entries:[{id:1,near}]},
        districtChunks:new Map([[1,{buildings:[{x:0,z:-15,height:20,width:12,depth:10}]}]])};
    function sector(x,z){
        const batch=new T.InstancedMesh(new T.BoxGeometry(2,2,2),new T.MeshBasicMaterial(),1);
        batch.setMatrixAt(0,new T.Matrix4().makeTranslation(x,3,z));
        return DriverSectorInstances.add(cityGroup,batch).meshes[0];
    }
    const hidden=sector(0,-40),behind=sector(0,30),edge=sector(22,-40),shadow=sector(0,-50);
    shadow.castShadow=true;
    const pass=new DriverSectorVisibility();
    const game={city,camera,scene,renderer:{render(){
        assert(!hidden.visible && !behind.visible && edge.visible && shadow.visible);
    }}};
    pass.render(game);
    assert.equal(pass.stats.occluded,1);
    assert.equal(pass.stats.outside,1);
    assert(hidden.visible && behind.visible);
    game.renderer.render=()=>assert(hidden.visible);
    near.visible=false;
    pass.render(game);
    near.visible=true;
    facade.material.transparent=true;
    pass.render(game);
    facade.material.transparent=false;
    camera.rotation.y=Math.PI;
    game.renderer.render=()=>assert(behind.visible && !hidden.visible);
    pass.render(game);
    game.renderer.render=()=>{throw Error('render failure')};
    assert.throws(()=>pass.render(game),/render failure/);
    assert(hidden.visible && behind.visible);
});

test('r128 dynamic groups preserve simulation, mission roles, beams, LOD and shadows',
    {skip:!process.env.THREE_R128},()=>{
    const T=require(process.env.THREE_R128);
    const {DriverSectorVisibility}=vm.runInNewContext(code,{THREE:T});
    const pass=new DriverSectorVisibility(),scene=new T.Scene(),cityGroup=new T.Group();
    const camera=new T.PerspectiveCamera(65,1,.1,250);
    camera.position.y=4;
    scene.add(cityGroup);
    function group(x,z){
        const root=new T.Group();
        root.position.set(x,0,z);
        scene.add(root);
        return root;
    }
    const playerCar={root:group(0,32)},targetCar={root:group(0,40)};
    const rear={root:group(0,28),speed:15},front={root:group(0,-32)};
    const beams={root:group(0,11),headlightBeams:{visible:true}};
    const parked={root:group(0,-100)},custom={root:group(0,35),_userCustomModel:true};
    const transition={root:group(0,30)},lod={root:group(0,45)};
    lod.root.visible=false;
    const ped={mesh:group(0,20)},walking={mesh:group(0,-80)};
    const game={scene,city:{cityGroup},camera,playerCar,targetCar,
        vehicles:[playerCar,targetCar,rear,front,beams,parked,custom,transition,lod],
        vehicleMountTransition:{vehicle:transition},pedManager:{pedestrians:[ped,walking]},
        renderer:{shadowMap:{enabled:false}}};
    function frame(check){
        game.renderer.render=()=>{
            assert(playerCar.root.visible && targetCar.root.visible && custom.root.visible);
            assert(transition.root.visible && !lod.root.visible);
            check();
        };
        pass.render(game);
        assert(!lod.root.visible && rear.root.visible && ped.mesh.visible && parked.root.visible);
        assert.equal(rear.speed,15);
    }
    frame(()=>{
        assert(!rear.root.visible && !ped.mesh.visible && beams.root.visible);
        assert(front.root.visible && walking.mesh.visible);
        assert.equal(pass.stats.actorsOutside,2);
    });
    camera.rotation.y=Math.PI;
    frame(()=>assert(rear.root.visible && ped.mesh.visible && !front.root.visible));
    camera.rotation.y=0;
    const sun=game.sunLight=new T.DirectionalLight();
    scene.add(sun,sun.target);
    sun.position.set(0,60,28);
    sun.target.position.set(0,0,28);
    sun.castShadow=game.renderer.shadowMap.enabled=true;
    Object.assign(sun.shadow.camera,{left:-20,right:20,top:20,bottom:-20,near:1,far:150});
    sun.shadow.camera.updateProjectionMatrix();
    frame(()=>assert(rear.root.visible && ped.mesh.visible && pass.stats.shadowKept===2));
    sun.castShadow=false;
    const near=new T.Group(),wall=new T.Mesh(new T.BoxGeometry(30,30,10),new T.MeshBasicMaterial());
    wall.geometry.translate(0,15.35,-22);
    wall.name='district-facades-test';
    wall.userData.driverAtlasParts=1;
    near.add(wall);
    cityGroup.add(near);
    game.city.districtLOD={entries:[{id:1,near}]};
    game.city.districtChunks=new Map([[1,{buildings:[{x:0,z:-22,height:30,width:30,depth:10}]}]]);
    frame(()=>{
        assert(!parked.root.visible && !walking.mesh.visible && front.root.visible);
        assert.equal(pass.stats.actorsOccluded,2);
    });
    walking.mesh.position.x=72;
    camera.aspect=2;
    camera.updateProjectionMatrix();
    frame(()=>assert(walking.mesh.visible));
    pass.actorsEnabled=false;
    frame(()=>assert(rear.root.visible && ped.mesh.visible && pass.stats.actorsTested===0));
    pass.actorsEnabled=true;
    assert.throws(()=>frame(()=>{throw Error('interrupted')}),/interrupted/);
    assert(rear.root.visible && ped.mesh.visible && !lod.root.visible);
});

test('r128 batches original diner, leaves a real doorway and releases R94 walls',
    {skip:!process.env.THREE_R128},()=>{
    const T=require(process.env.THREE_R128);
    const {DriverSectorVisibility,CityBuilder,DriverPlaceInteriorsR94:R94}=vm.runInNewContext(
        ['world/district-visibility','world/special-structures','world/city-builder',
         'gameplay/driver-place-interiors-r94'].map(source).join('\n')+
        '\n;({DriverSectorVisibility,CityBuilder,DriverPlaceInteriorsR94})',
        {THREE:T,DriverInteriorFinishes:{style:()=>({trim:1,light:1}),details:()=>[],
            addFloor(){},addSigns(){},addWheels(){}}});
    const scene=new T.Scene(),cityGroup=new T.Group();
    scene.add(cityGroup);
    const diner={id:'diner',kind:'diner',inside:{x:1120,z:0}};
    const city={cityGroup,preset:{id:'chicago'},interiors:[diner],buildingBoxes:[]};
    CityBuilder.prototype.buildInteriorRooms.call(city);
    const {mesh,walls}=diner.renderShell;
    assert.equal(mesh.count,15);
    assert.equal(walls.length,5);
    assert(mesh.geometry.boundingBox.containsPoint(new T.Vector3(1132,6,0)));
    assert.equal(diner.exit.z,-8.8);
    const camera=new T.PerspectiveCamera(80,1,.1,200);
    camera.position.set(1120,3,0);
    const pass=new DriverSectorVisibility();
    function probe(x,z){
        const m=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshBasicMaterial(),1);
        m.setMatrixAt(0,new T.Matrix4().makeTranslation(x,3,z));
        m.userData.driverSector='probe';
        m.geometry.boundingBox=new T.Box3().setFromCenterAndSize(
            new T.Vector3(x,3,z),new T.Vector3(1,1,1));
        m.frustumCulled=true;
        cityGroup.add(m);
        return m;
    }
    const door=probe(1120,-20),wall=probe(1130,-20);
    const game={camera,city,scene,renderer:{render(){
        assert(door.visible && !wall.visible && mesh.visible);
        assert.equal(pass.stats.wallFaces,5);
    }}};
    pass.render(game);
    assert(wall.visible);
    mesh.material.transparent=true;
    game.renderer.render=()=>assert(wall.visible && pass.stats.wallFaces===0);
    pass.render(game);
    const shop={id:'shop',kind:'loja',r94:true,inside:{x:1500,z:-320}};
    city.interiors.push(shop);
    assert(R94.enter(city,shop));
    assert.equal(shop.renderShell.walls.length,5);
    camera.position.set(1500,3,-320);
    game.renderer.render=()=>assert(pass.stats.wallFaces===5 && pass.stats.roomBatchesHidden===3);
    pass.render(game);
    assert(R94.leave(city,shop));
    assert.equal(shop.renderShell,null);
    game.renderer.render=()=>assert.equal(pass.stats.wallFaces,0);
    pass.render(game);
});

test('r128 exterior shell only occludes while opaque, aligned and attached',
    {skip:!process.env.THREE_R128},()=>{
    const T=require(process.env.THREE_R128);
    const {DriverSectorVisibility}=vm.runInNewContext(code,{THREE:T});
    const scene=new T.Scene(),cityGroup=new T.Group(),root=new T.Group();
    scene.add(cityGroup,root);
    const shell=new T.Mesh(new T.BoxGeometry(34,15,33),new T.MeshLambertMaterial());
    shell.position.set(0,7.7,-40);
    cityGroup.add(shell);
    const camera=new T.PerspectiveCamera(65,1,.1,220);
    camera.position.y=4;
    root.position.z=-110;
    const game={scene,camera,city:{cityGroup,solidShells:[shell]},vehicles:[{root}],renderer:{}};
    const pass=new DriverSectorVisibility();
    game.renderer.render=()=>assert(!root.visible && pass.stats.actorsOccluded===1);
    pass.render(game);
    assert(root.visible);
    game.renderer.render=()=>assert(root.visible);
    shell.material.transparent=true;
    pass.render(game);
    shell.material.transparent=false;
    shell.rotation.y=.5;
    pass.render(game);
    shell.rotation.y=0;
    cityGroup.remove(shell);
    pass.render(game);
});

test('r128 paused game skips duplicate frames but redraws camera and viewport changes',
    {skip:!process.env.THREE_R128},()=>{
    const THREE=require(process.env.THREE_R128);
    let time=1,draws=0;
    const Engine=vm.runInNewContext(source('engine/driver2-game-engine')+'\nDriver2GameEngine',
        {window:{},document:{hidden:false},requestAnimationFrame(){},THREE,performance:{now:()=>time}});
    const game=Object.create(Engine.prototype);
    game.camera=new THREE.PerspectiveCamera(65,1,.1,200);
    game.canvas={width:500,height:500};
    game.renderCityView=()=>draws++;
    game.isPaused=true;
    game.lastTime=0;
    for(;time<501;time+=10)game.animate();
    assert.equal(game.lastTime,491);
    assert.equal(draws,1);
    game.animate();
    game.camera.rotation.y=.1;
    game.animate();
    game.canvas.width=600;
    game.animate();
    game.camera.fov=70;
    game.camera.updateProjectionMatrix();
    game.animate();
    assert.equal(draws,5);
});
