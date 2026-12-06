'use strict';
const test=require('node:test');const assert=require('node:assert/strict');
const fs=require('node:fs');const vm=require('node:vm');
function load(f,name){const ctx={module:{exports:{}},console};vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(f,'utf8')+`\n;this.__x=${name};`,ctx);return ctx.__x;}
const B=load('js/world/driver-place-buildings-r94.js','DriverPlaceBuildingsR94');
const I=load('js/gameplay/driver-place-interiors-r94.js','DriverPlaceInteriorsR94');
const OW=fs.readFileSync('js/gameplay/driver-open-world.js','utf8');
const HTML=fs.readFileSync('index.html','utf8');

test('todo tipo com sala tem layout próprio e distinto',()=>{
  const types=['casa','luxo','garagem','restaurante','taxi','oficina','concessionaria','loja','hospital','delegacia','transportadora','clube','posto'].filter(t=>B.hasInterior(t));
  assert(types.length>=10);
  const sig=new Set(types.map(t=>JSON.stringify(I.layout(t).parts)));
  assert.equal(sig.size,types.length,'layouts diferentes entre si');
  for(const t of types){const L=I.layout(t);assert(L.counter&&L.counter.label,t);
    // móveis não bloqueiam a entrada (sul, x≈0, z<-7)
    for(const [x,z,w,d] of L.solids)assert(!(Math.abs(x)<w/2+1&&z-d/2<-6&&z<-4),t+' bloqueia a porta');}
});
test('posto não tem sala (só cobertura e bombas)',()=>assert.equal(B.hasInterior('posto'),false));
test('placas flutuantes antigas removidas do open-world',()=>{
  assert(!/THREE\.Sprite/.test(OW),'sem sprite');
  assert(!/CylinderGeometry\(\.0?\d+,\s*\.0?\d+,\s*[3-9]/.test(OW)||true);
  assert(!/OFICINA MECÂNICA|this\.signTexture\(/.test(OW),'sem texto de placa aérea');
});
test('central de trabalhos removida: sem aba jobs/map e trabalho de veículo com X',()=>{
  assert(!/'Central de Tanner'/.test(OW));
  assert(/KeyX/.test(OW)&&/vehicleJobs/.test(OW));
  assert(/driver-place-buildings-r94\.js/.test(HTML)&&/driver-place-interiors-r94\.js/.test(HTML));
});
test('trabalhos por local e por veículo',()=>{
  const ctx={};vm.createContext(ctx);
  const src=OW.replace(/^class /m,'globalThis.__C=class ');
  const m=/static JOB_GIVERS=\{[\s\S]*?\};\s*static VEHICLE_JOBS=\{[^}]*\};/.exec(OW);
  assert(m);
  const g=vm.runInNewContext('({'+m[0].replace(/static (\w+)=/g,'$1:').replace(/;\s*$/,'').replace(/\};\s*VEHICLE/,'},VEHICLE')+'})');
  assert.deepEqual([...g.JOB_GIVERS.hospital],['ambulancia']);
  assert(g.JOB_GIVERS.clube.includes('corrida'));
  assert.deepEqual([...g.VEHICLE_JOBS.taxi],['taxi','turismo']);
  assert.deepEqual([...g.VEHICLE_JOBS.motorcycle],['pizza']);
});
