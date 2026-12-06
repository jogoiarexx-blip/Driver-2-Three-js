'use strict';
const test=require('node:test');const assert=require('node:assert/strict');
const fs=require('node:fs');const vm=require('node:vm');
const ctx={};vm.createContext(ctx);
vm.runInContext(fs.readFileSync('js/gameplay/campaign-flow.js','utf8')+'\n;this.F=DriverCampaignFlow;',ctx);
const F=ctx.F;
test('diário: concluída, próxima e bloqueada por capítulo',()=>{
  const j=F.journal(new Set(['story_tipoff','story_witness']),()=>1500);
  const ch=j.find(c=>c.chapter==='chicago');
  assert.equal(ch.missions[0].state,'done');
  assert.equal(ch.missions[2].state,'next');
  assert.equal(ch.missions[3].state,'locked');
  assert.equal(j.length,4);
  assert(j.every(c=>c.missions.every(m=>m.title&&!/^story_/.test(m.title))),'todas têm título em português');
});
test('15 missões da campanha no diário',()=>{
  const n=F.journal(new Set(),()=>0).reduce((a,c)=>a+c.missions.length,0);
  assert.equal(n,15);
});
