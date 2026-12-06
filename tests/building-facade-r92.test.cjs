'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const F=require('../js/world/building-facade-r92.js');
function boxUV(){ // mesma ordem de faces/vértices da BoxGeometry do Three
    const q=[0,1, 1,1, 0,0, 1,0],a=[];for(let f=0;f<6;f++)a.push(...q);return a;
}
test('UV das laterais repete por vão e andar; topo por pegada',()=>{
    const uv=F.scaleBoxUV(boxUV(),7.2,15.2,10.8);
    // face +z (índice 4): largura w=7.2 → 2 vãos, altura 15.2 → 4 andares
    const i=(4*4+1)*2;assert.equal(uv[i],2);assert.equal(uv[i+1],4);
    // face +x (índice 0): largura d=10.8 → 3 vãos
    const j=(0*4+1)*2;assert.equal(uv[j],3);assert.equal(uv[j+1],4);
    // topo +y (índice 2): w/tw e d/tw
    const k=(2*4+1)*2;assert.equal(uv[k],2);assert.equal(uv[k+1],3);
});
test('seed determinístico e dentro da faixa',()=>{
    for(let s=0;s<50;s++){const v=F.pick(s,3);assert.ok(v>=0&&v<3);assert.equal(v,F.pick(s,3))}
});
test('dress ignora geometrias que não são caixas ou são pequenas',()=>{
    global.THREE={};
    assert.equal(F.dress({geometry:{type:'SphereGeometry'},userData:{}}),false);
    assert.equal(F.dress({geometry:{type:'BoxGeometry',parameters:{width:2,height:3,depth:2}},userData:{}}),false);
    delete global.THREE;
});
