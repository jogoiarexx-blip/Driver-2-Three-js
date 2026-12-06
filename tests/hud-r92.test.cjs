'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const H=require('../js/ui/driver-hud-r92.js');
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-9,a+' vs '+b);
test('bússola: alvo à frente = 0, atrás = ±π, +X com heading 0 fica à esquerda',()=>{
    near(H.bearing({x:0,z:0},0,{x:0,z:50}),0);
    near(Math.abs(H.bearing({x:0,z:0},0,{x:0,z:-50})),Math.PI);
    near(H.bearing({x:0,z:0},0,{x:50,z:0}),-Math.PI/2);   // esquerda na tela
    near(H.bearing({x:0,z:0},0,{x:-50,z:0}),Math.PI/2);   // direita na tela
});
test('bússola gira junto com o carro',()=>{
    // carro virado para +X (heading π/2): alvo em +X está à frente.
    near(H.bearing({x:0,z:0},Math.PI/2,{x:50,z:0}),0);
});
test('distância e severidade',()=>{
    assert.equal(H.format(203),'205 m');assert.equal(H.format(1500),'1.5 km');
    assert.equal(H.severity(10),'ok');assert.equal(H.severity(60),'warn');assert.equal(H.severity(90),'crit');
});
