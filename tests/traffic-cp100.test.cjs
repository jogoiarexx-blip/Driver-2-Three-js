'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const code=fs.readFileSync('js/traffic/traffic-ai.js','utf8');
const AI=vm.runInNewContext(code+'\nDriverTrafficAI',{
 Math:Object.assign(Object.create(Math),{random:()=>.95}),
 THREE:{MathUtils:{clamp:(v,a,b)=>Math.min(b,Math.max(a,v))}},
 DriverChicagoGooseIslandStreet:{NORTH_Z:240,SOUTH_Z:160},
 DriverRoadGeometry:{segmentDrivable:(c,x,z,u,v,r)=>!c.isPointBlocked(u,v,r)}
});
const city=()=>({preset:{id:'chicago'},isPointBlocked:()=>false,isWaterAt:()=>false,
 isTrafficGreen:()=>true,chicagoGooseIslandStreet:{accessReady:true}});
test('Goose Island usa a ligação leste e reavalia as saídas obstruídas',()=>{
 for(const [blocked,sign] of [[()=>false,1],[(x,z,r)=>x===-160&&r>=1.55,-1],[()=>true,0]]){
  const c=city(),ai=new AI(c),route={isIslandSpine:true,sign:1};
  c.isPointBlocked=blocked;
  ai.chooseNext({x:-196,z:234,heading:0,gooseIslandVisitor:true},route,null,false);
  if(sign){assert.equal(route.sign,sign);assert.equal(route.target.x,sign>0?-160:-240);}
  else assert(route.reverseTimer>0);
 }
});
const car={x:4,z:0,heading:0,speed:8};
const wreck={x:4,z:16,damage:80,speed:0};
function pass(c,block,seconds=2){
 const ai=new AI(c),v={...car};
 for(let i=0;i<seconds*20;i++)ai.overtakeTarget(v,[v,block],.05,AI.deadObstacle);
 return v._ovt;
}
test('civil antecipa destroço e escolhe o lado livre',()=>{
 const c=city();c.isWaterAt=x=>x<0;
 const st=pass(c,wreck,.8);
 assert.equal(st.ignore,wreck);assert.equal(st.side,1);
});
test('fila normal, outro nível e passagem obstruída não autorizam desvio',()=>{
 const c=city();
 assert(!pass(c,{...wreck,z:10,damage:0}).time);
 assert(!pass(c,{...wreck,z:10,y:6}).time);
 c.isPointBlocked=(x,z)=>z>15;
 assert(!pass(c,{...wreck,z:10}).time);
});
test('distância de frenagem usa o mais próximo em qualquer ordem',()=>{
 const ai=new AI(city()),near={...wreck,z:6};
 assert.equal(ai.vehicleAhead(car,[wreck,near]),6);
 assert.equal(ai.vehicleAhead(car,[near,wreck]),6);
});
