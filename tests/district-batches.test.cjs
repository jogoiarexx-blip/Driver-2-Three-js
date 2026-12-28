'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const vm=require('node:vm'),fs=require('node:fs');
const read=p=>fs.readFileSync(require.resolve('../js/'+p+'.js'),'utf8');
const enabled={skip:!process.env.THREE_R128};
function harness(){
    const THREE=require(process.env.THREE_R128);
    assert.equal(THREE.REVISION,'128');
    const modules=['render/driver-sector-instances','world/district-visibility',
        'world/special-structures','world/urban-districts','world/chicago-city-plan',
        'world/chicago-overhaul','world/havana-overhaul','world/rio-overhaul',
        'world/vegas-overhaul','world/city-builder','ui/driver-boot-flow'];
    const classes=vm.runInNewContext(modules.map(read).join('\n')+
        '\n;({CityBuilder,DriverBootFlow})',{THREE});
    const city=Object.create(classes.CityBuilder.prototype);
    city.cityGroup=new THREE.Group();
    city.districtMaterialCache=new Map();
    city.buildLegacyDistrictFacades=()=>{}; // Compare only the decoration pass.
    return {THREE,city,Boot:classes.DriverBootFlow};
}
test('CP105 preserves box positions, dimensions, colors and lighting per district',enabled,()=>{
    const {THREE:T,city}=harness();
    function boxes(group){
        const rows=[],m=new T.Matrix4(),c=new T.Color();
        for(const o of group.children){
            if(!o.isInstancedMesh)continue;
            const {width,height,depth}=o.geometry.parameters;
            for(let i=0;i<o.count;i++){
                o.getMatrixAt(i,m);
                o.getColorAt(i,c);
                const e=m.elements;
                rows.push([o.material.type,c.getHex(),e[12],e[13],e[14],
                    e[0]*width,e[5]*height,e[10]*depth].map(n=>
                    typeof n==='number'?n.toFixed(4):n).join(','));
            }
        }
        return rows.sort();
    }
    for(const id of ['chicago','havana','rio','vegas']){
        city.preset={id};
        city.districtMaterialCache.clear();
        const chunk={id,buildings:[{x:40,z:-40,height:26},{x:120,z:-40,height:36}]};
        const before=new T.Group();
        city.addDistrictFacadeDetails(chunk,before);
        const after=city.buildNearDistrict(chunk);
        const second=city.buildNearDistrict({id:id+'2',buildings:[{x:840,z:80,height:24}]});
        assert.deepEqual(boxes(after),boxes(before));
        assert.equal(after.userData.detailBatches,2);
        assert(after.children.length<before.children.length);
        const batches=g=>g.children.filter(o=>o.name.startsWith('district-details-'));
        for(const [i,b] of batches(after).entries()){
            assert.equal(b.material,batches(second)[i].material);
            assert.notEqual(b.geometry,batches(second)[i].geometry);
            assert(b.frustumCulled && b.geometry.boundingSphere.radius<150);
        }
        console.log(id,before.children.length,'->',after.children.length,after.userData.detailBoxes,'boxes');
    }
});
test('CP105 warm-up primes missing instancing variants and cleans up on failure',enabled,()=>{
    const {THREE:T,city,Boot}=harness();
    city.preset={id:'rio'};
    const scene=new T.Scene(),camera=new T.PerspectiveCamera(),near=new T.Group();
    const [solid,glow]=city.districtBoxMaterials();
    near.add(new T.InstancedMesh(new T.BoxGeometry(),solid,1));
    scene.add(near);
    city.districtLOD={entries:[{near}]};
    city.updateDistrictLOD=()=>{};
    let disposed=0,rendered=0;
    const game={scene,camera,city,getPlayerPosition:()=>({}),renderer:{
        compile(s){
            assert.equal(s.children.length,2);
            const probe=s.children[1];
            assert(probe.isInstancedMesh && probe.instanceColor && !probe.visible);
            assert.equal(probe.material,glow);
            probe.geometry.addEventListener('dispose',()=>disposed++);
        },
        render(){assert.equal(scene.children.length,1);rendered++;}
    }};
    Boot.shaderTask(game,()=>{});
    assert.equal(disposed,1);
    assert.equal(rendered,1);
    game.renderer.compile=()=>{throw Error('compile failed')};
    assert.throws(()=>Boot.shaderTask(game,()=>{}),/compile failed/);
    assert.equal(scene.children.length,1);
    assert.equal(city.districtBoxMaterials()[1],glow);
});
