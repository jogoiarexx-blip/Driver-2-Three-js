'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {DriverGamepad}=require('../js/input/driver-gamepad.js');
const pad=(axes,btn={})=>({axes,buttons:Array.from({length:17},(_,i)=>({pressed:!!btn[i],value:btn[i]||0}))});
test('zona morta ignora ruído e normaliza o resto',()=>{
    assert.equal(DriverGamepad.deadzone(0.1),0);
    assert.equal(DriverGamepad.deadzone(1),1);
    assert.equal(DriverGamepad.deadzone(-1),-1);
    const m=DriverGamepad.deadzone(0.59);assert.ok(m>0.45&&m<0.55);
});
test('gatilhos: RT acelera, LT freia/ré, ambos se compõem',()=>{
    assert.equal(DriverGamepad.axes(pad([0,0],{7:1})).throttle,1);
    assert.equal(DriverGamepad.axes(pad([0,0],{6:1})).throttle,-1);
    assert.equal(DriverGamepad.axes(pad([0,0],{7:.5,6:.25})).throttle,.25);
});
test('stick esterça; D-pad não esterça',()=>{
    assert.ok(DriverGamepad.axes(pad([-.8,0])).steer<0);
    assert.equal(DriverGamepad.axes(pad([0,0],{14:1,15:1})).steer,0);
});
test('todos os botões mapeados apontam para atalhos existentes',()=>{
    const codes=Object.values(DriverGamepad.BUTTONS);
    assert.equal(new Set(codes).size,codes.length);
    for(const c of ['Escape','Tab','KeyK','KeyE','Space'])assert.ok(codes.includes(c));
});
