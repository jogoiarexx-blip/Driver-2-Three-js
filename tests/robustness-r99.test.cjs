'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const R=vm.runInNewContext(fs.readFileSync(path.join(__dirname,'..','js/engine/driver-robustness-r99.js'),'utf8')+'\nDriverRobustnessR99',
    {String,Number,Date});

test('registro circular mantém só os últimos erros e trunca textos',()=>{
    const l=[];
    for(let i=0;i<30;i++)R.push(l,{msg:'e'+i+'x'.repeat(500),at:i});
    assert.equal(l.length,R.MAX);
    assert.ok(l[0].msg.startsWith('e10'));
    assert.ok(l.every(e=>e.msg.length<=200));
});
test('rajada: 5 erros em 5 s dispara; espaçados não',()=>{
    const burst=[];for(let i=0;i<5;i++)R.push(burst,{msg:'a',at:1000+i*100});
    assert.equal(R.burst(burst,1500),true);
    const slow=[];for(let i=0;i<5;i++)R.push(slow,{msg:'a',at:i*10000});
    assert.equal(R.burst(slow,40000),false);
    assert.equal(R.burst([],0),false);
});
test('entradas inválidas não quebram',()=>{
    const l=[];R.push(l,{});R.push(l,{msg:null,src:undefined,at:'x'});
    assert.equal(l.length,2);assert.equal(l[1].at,0);
});
