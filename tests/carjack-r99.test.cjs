'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const C=vm.runInNewContext(fs.readFileSync(path.join(__dirname,'..','js/gameplay/driver-carjack-r99.js'),'utf8')+'\nDriverCarjackR99',
    {Math,Number,String});
const game={playerCar:{}};
const civ=()=>({_civTrafficR99:true,name:'SEDAN'});
test('só tráfego civil de IA nunca dirigido pelo jogador é roubável',()=>{
    assert.equal(C.eligible(civ(),game),true);
    assert.equal(C.eligible({name:'x'},game),false);                // sem marca de tráfego
    for(const k of ['isPolice','isSecret','isTarget','isMafia','missionParked','_playerTouchedR99','_abandonedR91','isTaxi','_companyPlace'])
        assert.equal(C.eligible({...civ(),[k]:true},game),false,k);
    assert.equal(C.eligible({...civ(),bodyStyle:'motorcycle'},game),false);
    assert.equal(C.eligible(game.playerCar,game),false);
    assert.equal(C.eligible(null,game),false);
});
test('roubo para o carro, gera procurado e só acontece uma vez',()=>{
    const g={felony:0,playerCar:{},scene:null};
    const j=new C(g),car={...civ(),speed:20,heading:0,x:0,z:0};
    assert.equal(j.start(car),true);
    assert.equal(car.speed,0);assert.equal(g.felony,C.FELONY);
    assert.equal(j.start(car),false);assert.equal(g.felony,C.FELONY);
});
test('procurado não passa de 100',()=>{
    const g={felony:97,playerCar:{}};new C(g).start({...civ(),heading:0,x:0,z:0});
    assert.equal(g.felony,100);
});
