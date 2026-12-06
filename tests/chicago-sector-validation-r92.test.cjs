'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const r=JSON.parse(fs.readFileSync(path.join(__dirname,'..','chicago','sector-validation-r92.json'),'utf8'));
const inv=JSON.parse(fs.readFileSync(path.join(__dirname,'..','chicago','sector-inventory-r30.json'),'utf8'));
test('R92: relatório cobre exatamente os 54 setores PS1, sem duplicar',()=>{
    assert.equal(r.sectorsDetail.length,54);
    assert.deepEqual(r.sectorsDetail.map(s=>s.id).sort(),inv.sectors.map(s=>s.id).sort());
});
test('R92: nenhum setor é certificado sem teste humano e dispositivo real',()=>{
    assert.equal(r.sectorsCertifiedForGameplay,0);
    for(const s of r.sectorsDetail){
        assert.equal(s.certifiedForGameplay,false);
        assert.ok(s.pending.includes('teste humano E4'));
    }
});
test('R92: veredictos coerentes com as medições',()=>{
    const ok=new Set(['via-ligada','via-ligada-com-degrau','alem-da-malha-dirigivel','sem-via-medida','via-isolada','fora-do-mundo-jogavel']);
    const total=Object.values(r.summary).reduce((a,b)=>a+b,0);assert.equal(total,54);
    for(const s of r.sectorsDetail){
        assert.ok(ok.has(s.verdict),s.id);
        if(s.verdict==='sem-via-medida')assert.equal(s.laneSamples,0);
        if(s.verdict==='via-ligada'||s.verdict==='via-ligada-com-degrau'){
            assert.ok(s.laneSamples>0&&s.reachableByAStar===true,s.id);
            assert.ok(Math.abs(s.goal.x)<=r.roadExtent+80&&Math.abs(s.goal.z)<=r.roadExtent+80,s.id);
        }
        assert.equal(s.samples,196);
    }
});
