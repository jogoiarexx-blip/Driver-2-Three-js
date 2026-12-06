'use strict';
/** R91 — CP03 identidade das cidades, CP09 obstáculos mortos, CP14 IA escalonada. */
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
const RI=vm.runInNewContext(read('js/world/regional-city-identity-r91.js')+'\nDriverRegionalCityIdentity',{Math,Number,String,Float32Array});
const city=id=>({preset:{id},buildingBoxes:[],isWaterAt:(x,z)=>z>34.85&&z<65.15&&Math.abs(x)>12.25});

test('só cidades regionais; praças especiais e junto à água preservadas; 1/3 segue praça',()=>{
    assert.equal(RI.claims(city('chicago'),40,-40+0),false);
    const c=city('havana');
    let parks=0,claimed=0;
    for(let bx=-280;bx<=280;bx+=80)for(let bz=-280;bz<=280;bz+=80){if(!RI.isParkBlock(bx,bz))continue;parks++;
        if(RI.claims(c,bx,bz))claimed++;
    }
    assert(claimed>parks*.45&&claimed<parks*.8,'cerca de 2/3 ('+claimed+'/'+parks+')');
    for(const k of RI.RESERVED){const [x,z]=k.split(':').map(Number);assert.equal(RI.claims(c,x,z),false,k);}
    assert.equal(RI.isParkBlock(-200,40),true);assert.equal(RI.claims(c,-200,40),false,'quadra no canal');
    assert.equal(RI.claims(c,-120,-120),false,'casa de Tanner');
});
test('colisores dentro do lote/estacionamento: faixas e calçadas livres',()=>{
    for(const id of ['havana','vegas','rio']){
        const c=city(id);
        for(let bx=-280;bx<=280;bx+=80)for(let bz=-280;bz<=280;bz+=80){
            if(RI.claims(c,bx,bz))RI.addBlock(c,bx,bz);
        }
        assert(c.buildingBoxes.length>20,id);
        for(const b of c.buildingBoxes){
            const cx=Math.round(((b.minX+b.maxX)/2-40)/80)*80+40,cz=Math.round(((b.minZ+b.maxZ)/2+40)/80)*80-40;
            const ext=Math.max(Math.abs(b.minX-cx),Math.abs(b.maxX-cx),Math.abs(b.minZ-cz),Math.abs(b.maxZ-cz));
            assert(ext<=29,id+': colisor até a faixa de estacionamento ('+ext.toFixed(1)+')');
            // Faixa de rolagem: 36 ± 1,2 m do centro da quadra.
            for(const [p,q] of [[b.minX,b.maxX],[b.minZ,b.maxZ]]){
                const lo=Math.min(Math.abs(p-(cx)),Math.abs(q-cx));
            }
            const w=b.maxX-b.minX,d=b.maxZ-b.minZ;
            if(w<6&&d<6)continue;                // carros estacionados
            assert(ext<=20,id+': prédio dentro do lote ('+ext.toFixed(1)+')');
        }
        assert(c._identity.solid.length>100,id+': geometria gerada');
    }
});
test('Havana pastel com arcadas; Vegas com neon; Rio com torres altas',()=>{
    const h=city('havana');RI.claims(h,120,-120);RI.addBlock(h,120,-120);
    assert(h._identity.solid.some(b=>b.w<1&&b.h===4.2),'colunas da arcada');
    const v=city('vegas');let n=0;
    for(let bx=-280;bx<=280;bx+=80)for(let bz=-280;bz<=280;bz+=80){
        if(RI.claims(v,bx,bz)){RI.addBlock(v,bx,bz);n++;}}
    assert(v._identity.glow.length>=n*2,'letreiros/janelas neon');
    const r=city('rio');RI.claims(r,120,-120);RI.addBlock(r,120,-120);
    assert(r._identity.solid.some(b=>b.h>=26&&b.w===15),'torres de 26 m ou mais');
});
test('determinístico: mesma cidade gera os mesmos quarteirões',()=>{
    const a=city('rio'),b=city('rio');
    for(const c of [a,b])for(let bx=-280;bx<=280;bx+=80)for(let bz=-280;bz<=280;bz+=80){if(RI.claims(c,bx,bz))RI.addBlock(c,bx,bz);}
    assert.deepEqual(a.buildingBoxes,b.buildingBoxes);
});
test('obstáculo morto: acidente, missão, reboque ou abandono — não fila de semáforo',()=>{
    const src=read('js/traffic/traffic-ai.js');
    const m=src.match(/static deadObstacle\(v\)\{[\s\S]*?\n    \}/);assert(m);
    const dead=vm.runInNewContext('('+m[0].replace('static deadObstacle','function')+')');
    assert.equal(dead({damage:70}),true);assert.equal(dead({missionParked:true}),true);
    assert.equal(dead({_abandonedR91:true}),true);assert.equal(dead({_cp07Towed:true}),true);
    assert.equal(dead({damage:10,speed:0}),false,'carro esperando sinal');
    assert(src.includes('this.overtakeTarget(car,vehicles,dt,DriverTrafficAI.deadObstacle)'));
});
test('IA distante escalonada sem tocar polícia, alvos e missões',()=>{
    const e=read('js/engine/driver2-game-engine.js');
    assert(e.includes('if(aiSlot%3!==this._aiFrame)continue;'));
    assert(/const far=!vehicle\.isPolice&&!vehicle\.isTarget&&!vehicle\.isMafia&&\s*!vehicle\.scriptedDrive&&!vehicle\._cp07Rival/.test(e));
    assert(e.includes('stepDt=Math.min(.1,vehicle._aiAcc)'));
    const h=read('index.html');
    assert(h.indexOf('regional-city-identity-r91.js')<h.indexOf('world/city-builder.js'));
});
test('civil keeps its bypass until it has cleared the wreck',()=>{
    const AI=vm.runInNewContext(read('js/traffic/traffic-ai.js')+'\nDriverTrafficAI');
    const ai=Object.create(AI.prototype);
    ai.city={isWaterAt:()=>false,isPointBlocked:()=>false};
    const car={x:0,z:0,heading:0,speed:0};
    const wreck={x:0,z:10,heading:0,speed:0,damage:80};
    const vehicles=[car,wreck];
    assert(ai.overtakeTarget(car,vehicles,1.3,AI.deadObstacle));
    assert(ai.overtakeTarget(car,vehicles,3.1,AI.deadObstacle));
    assert(ai.overtakeTarget(car,vehicles,.1,AI.deadObstacle));
    car.z=20;
    assert.equal(ai.overtakeTarget(car,vehicles,.1,AI.deadObstacle),null);
    assert.equal(car._ovt.time,0);
});
