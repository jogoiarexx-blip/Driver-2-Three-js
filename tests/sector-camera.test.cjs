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
