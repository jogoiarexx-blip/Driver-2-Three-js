'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const src=fs.readFileSync(path.join(__dirname,'..','js/entities/tanner-weapon-r95.js'),'utf8');
const W=vm.runInNewContext(src+'\nDriverTannerWeaponR95',{Math,Number,setTimeout:()=>0});
function game(){
    const hits=[];
    const g={mode:'on_foot',felony:0,input:{},isPaused:false,
        tanner:{group:{position:{x:0,y:0,z:0}},heading:0,vehicleBoneRig:null},
        city:{},pedManager:{pedestrians:[]},audio:{},scene:null};
    return g;
}
function armed(){const w=new W(game());w.drawn=true;w.drawLeft=0;w.tracer=()=>{w.tr=(w.tr||0)+1;};w.attach=()=>{};return w;}

test('três armas com munição independente',()=>{
    const w=armed();
    assert.equal(W.ORDER.join(),'pistola,submetralhadora,espingarda');
    w.fire();assert.equal(w.mag,11);
    assert.equal(w.cycle(),true);assert.equal(w.cur,'submetralhadora');assert.equal(w.mag,30);
    w.drawLeft=0;w.cycle();assert.equal(w.cur,'espingarda');assert.equal(w.mag,6);
    w.drawLeft=0;w.cycle();assert.equal(w.cur,'pistola');assert.equal(w.mag,11);
});
test('espingarda dispara vários projéteis e gera mais procurado que a pistola',()=>{
    const a=armed();a.fire();const heatPistol=a.game.felony;
    const b=armed();b.cur='espingarda';b.mag=6;b.reserve=24;b.fire();
    assert.equal(b.tr,5);assert.ok(b.game.felony>heatPistol);
});
test('submetralhadora repete tiros mais rápido',()=>{
    assert.ok(W.SPECS.submetralhadora.cooldown<W.SPECS.pistola.cooldown/2);
});
test('recarga respeita o carregador da arma atual',()=>{
    const w=armed();w.cur='espingarda';w.mag=2;w.reserve=24;
    assert.equal(w.reload(),true);w.update(2);
    assert.equal(w.mag,6);assert.equal(w.reserve,20);
});
