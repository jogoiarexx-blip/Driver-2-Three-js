'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const r=JSON.parse(fs.readFileSync(path.join(__dirname,'..','chicago','sector-validation-r96.json'),'utf8'));
const nav=fs.readFileSync(path.join(__dirname,'..','js','traffic','pursuit-navigation.js'),'utf8');
test('R96: 54 setores medidos, nenhum certificado',()=>{
    assert.equal(r.sectorsDetail.length,54);
    assert.equal(r.sectorsCertifiedForGameplay,0);
    assert.ok(r.sectorsDetail.every(s=>s.certifiedForGameplay===false));
});
test('R96: rota A* alcança a grande maioria dos setores (antes: 21 de 54)',()=>{
    const reach=r.sectorsDetail.filter(s=>s.reachableByAStar).length;
    assert.ok(reach>=45,'alcançáveis: '+reach);
    assert.equal(r.summary['alem-da-malha-dirigivel']||0,0);
});
test('R96: malha ampliada só ativa fora de ±320 m (missões atuais inalteradas)',()=>{
    assert.match(nav,/const wide=/);
    assert.match(nav,/cap=wide\?900:150/);
});
