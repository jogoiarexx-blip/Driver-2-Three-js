'use strict';
/** R98/CP13 — pacote de save unificado. */
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
const base={Math,Date,JSON,Number,String,Object,Array,Set,Map};
const ctx=vm.createContext({...base});
vm.runInContext(read('js/gameplay/driver-economy.js')+'\nthis.DriverEconomy=DriverEconomy;',ctx);
vm.runInContext(read('js/gameplay/checkpoint-route.js')+'\n'+read('js/gameplay/home-save.js')+'\nthis.DriverHomeSave=DriverHomeSave;',ctx);
vm.runInContext(read('js/gameplay/driver-save-bundle-r98.js')+'\nthis.B=DriverSaveBundleR98;',ctx);
const B=ctx.B,Eco=ctx.DriverEconomy;
const store=()=>{const m=new Map();return {m,getItem:k=>m.has(k)?m.get(k):null,setItem:(k,v)=>m.set(k,String(v))};};

test('exporta economia e reimporta em outro armazenamento',()=>{
    const a=store(),e=new Eco(a);e.credit(777,'teste','job');e.persist();
    const text=B.exportBundle(a);
    const b=store();
    const r=B.importBundle(b,text);
    assert.equal(r.ok,true);assert.equal(r.economy,true);
    assert.equal(new Eco(b).balance,e.balance);
});
test('adulteração, formato e versão inválidos não gravam nada',()=>{
    const a=store(),e=new Eco(a);e.persist();
    const o=JSON.parse(B.exportBundle(a));
    const tamper=JSON.parse(JSON.stringify(o));tamper.payload.economy.balance=99999999;
    const bad=[JSON.stringify(tamper),'{',JSON.stringify({...o,format:'x'}),
        JSON.stringify({...o,version:9}),'x'.repeat(500000),JSON.stringify({...o,payload:{}})];
    for(const t of bad){
        const s=store();
        assert.equal(B.importBundle(s,t).ok,false);
        assert.equal(s.m.size,0);
    }
});
test('importação guarda backup do estado anterior e permite restaurar',()=>{
    const a=store(),ea=new Eco(a);ea.credit(1000,'x','job');ea.persist();
    const incoming=B.exportBundle(a);
    const s=store(),es=new Eco(s);es.persist();const before=es.balance;
    assert.equal(B.importBundle(s,incoming).ok,true);
    assert.notEqual(new Eco(s).balance,before);
    assert.equal(B.restoreBackup(s).ok,true);
    assert.equal(new Eco(s).balance,before);
});
test('pacote sem partes é recusado',()=>{
    const s=store();
    const body={campaign:null,economy:null};
    const t=JSON.stringify({format:B.FORMAT,version:1,checksum:B.checksum(JSON.stringify(body)),payload:body});
    assert.equal(B.importBundle(s,t).ok,false);
});
