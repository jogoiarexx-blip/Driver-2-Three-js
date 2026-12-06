'use strict';
const test=require('node:test');const assert=require('node:assert/strict');
const fs=require('node:fs');const vm=require('node:vm');
const ctx={module:{exports:{}},DriverChicagoNeighborhoods:{DISTRICTS:[{name:'GREEKTOWN',x:-156,z:-72},{name:'GOLD COAST',x:230,z:124}]}};
vm.createContext(ctx);
vm.runInContext(fs.readFileSync('js/ui/driver-district-banner-r95.js','utf8')+'\n;this.B=DriverDistrictBannerR95;',ctx);
test('bairro por posição',()=>{
  assert.equal(ctx.B.districtAt('chicago',-150,-70),'GREEKTOWN');
  assert.equal(ctx.B.districtAt('chicago',0,300),null);
  assert.equal(ctx.B.districtAt('vegas',-120,-120),'THE STRIP');
});
test('placas de bairro removidas do mundo',()=>{
  const s=fs.readFileSync('js/world/chicago-neighborhoods.js','utf8');
  assert(/static buildMarkers\(root\) \{\s*return 0;/.test(s));
});
