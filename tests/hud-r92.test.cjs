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

test('R99 próxima missão separa título, distância e instrução',()=>{
    assert.deepEqual(H.missionView({pending:'01 • SURVEILLANCE TIP OFF • Gold Coast • 166m • SIGA O NÚMERO NO RADAR'}),{kind:'PRÓXIMA MISSÃO',title:'01 • SURVEILLANCE TIP OFF • Gold Coast',metric:'166 m',detail:'SIGA O NÚMERO NO RADAR'});
});
test('R99 missão ativa mantém cronômetro no resumo e prioriza a missão atual',()=>{
    const v=H.missionView({active:true,title:'Perseguição',timer:'00:45.00',progress:'ETAPA 1/3',objective:'Siga o carro',pending:'Outra missão • 30m'});
    assert.equal(v.kind,'MISSÃO ATUAL');assert.equal(v.title,'Perseguição');assert.equal(v.metric,'00:45.00');assert.equal(v.detail,'ETAPA 1/3 • Siga o carro');
});
test('R99 passeio livre não inventa missão ou distância',()=>{
    const v=H.missionView({distance:'20 m'});assert.equal(v.title,'Passeio livre');assert.equal(v.metric,'');
});

test('R100 combustível acompanha economia, inclusive modo clássico',()=>{
    assert.deepEqual(H.fuelView({fuel:78,settings:{fuelEnabled:true}}),{pct:78,label:'78%',low:false});
    assert.deepEqual(H.fuelView({fuel:5,settings:{fuelEnabled:true}}),{pct:5,label:'5%',low:true});
    assert.equal(H.fuelView({fuel:5,settings:{fuelEnabled:false}}).label,'CLÁSSICO');
    assert.equal(H.fuelView(null).label,'—');
});
test('R100 GPS calcula distância ao longo das ruas',()=>{
    assert.equal(H.pathMeters({x:0,z:0},[{x:30,z:0},{x:30,z:40}]),70);
});
test('R100 GPS diferencia caminho validado de linha direta',()=>{
    const dashes=[],ctx={save(){},restore(){},setLineDash(v){dashes.push(v)},beginPath(){},moveTo(){},lineTo(){},stroke(){}};
    H.drawGpsRoute(ctx,{x:0,z:0},1,{x:20,z:20},[{x:20,z:0},{x:20,z:20}]);
    H.drawGpsRoute(ctx,{x:0,z:0},1,{x:20,z:20},null);
    assert.deepEqual(dashes,[[],[3,5]]);
});
