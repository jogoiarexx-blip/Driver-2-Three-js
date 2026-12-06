'use strict';
/** R90 — CP09 despacho/rádio/civis, CP07 corrida contra IA, CP08 perfis. */
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
const PD=vm.runInNewContext(read('js/police/police-dispatch.js')+'\nDriverPoliceDispatch',{Math,Number,Infinity});
const plan=(city,a,b)=>[{x:a.x,z:a.z},{x:b.x,z:b.z}];
const SA=vm.runInNewContext(read('js/gameplay/driver-side-activities.js')+'\nDriverSideActivities',
    {Math,Number,String,Infinity,Map,Set,DriverPursuitNavigation:{plan,edge:()=>true,STEP:80,LIMIT:320}});
const OW=vm.runInNewContext(read('js/gameplay/driver-open-world.js')+'\nDriverOpenWorld',
    {Math,Date,JSON,Number,String,Object,Array,Set,Map,DriverSideActivities:SA,DriverEconomy:{}});

const cop=(x,z=0)=>({isPolice:true,x,z,heading:0,speed:20});
test('estrelas definem o raio de despacho e o engajamento persiste até zerar',()=>{
    const p={x:0,z:0},near=cop(90),mid=cop(180),far=cop(600);
    assert.equal(PD.responds(near,p,25),false,'25 ainda não é procurado');
    assert.equal(PD.responds(near,p,20.1),false);
    assert.equal(PD.responds(near,p,30),true,'2★: 90 m responde');
    assert.equal(PD.responds(mid,p,30),true,'2★: 180 m responde');
    assert.equal(PD.responds(far,p,30),false,'2★: 600 m não responde');
    assert.equal(PD.responds(far,p,75),true,'4★: todas respondem');
    // Já engajada: continua mesmo se o nível cair, até sair do procurado.
    far.x=5000;assert.equal(PD.responds(far,p,30),true);
    assert.equal(PD.responds(far,p,10),false);assert.equal(far._dispatchEngaged,false);
    assert.equal(PD.responds({x:0,z:0},p,90),false,'civil nunca responde');
});
test('rádio repassa o avistamento às viaturas engajadas sem visão',()=>{
    const a=cop(50),b=cop(400),c=cop(900);
    a._dispatchEngaged=b._dispatchEngaged=true;   // c não engajada
    const mem=new Map([[a,{visible:true}],[b,{visible:false,remaining:0}],[c,{visible:false,remaining:0}]]);
    const st=PD.radio({},[a,b,c],mem,{x:10,z:20},60,.1);
    assert.equal(st.status,'seen');
    assert.deepEqual([mem.get(b).lastKnown.x,mem.get(b).lastKnown.z],[10,20]);
    assert(mem.get(b).remaining>=4);
    assert.equal(mem.get(c).lastKnown,undefined,'não engajada não recebe');
    // Sem ninguém vendo: status de busca, sem repasse.
    mem.get(a).visible=false;mem.get(b).lastKnown=null;
    const st2=PD.radio(st,[a,b],mem,{x:99,z:99},60,2);
    assert.equal(st2.status,'search');assert.equal(mem.get(b).lastKnown,null);
    assert.equal(PD.radio({},[a],mem,{x:0,z:0},0,.1).status,'clear');
});
test('civil encosta só com viatura engajada logo atrás e mais rápida',()=>{
    const civ={x:0,z:0,heading:0,speed:10};
    const c=cop(0,-20);c._dispatchEngaged=true;
    assert.equal(PD.shouldYield(civ,[civ,c],60),true);
    assert.equal(PD.shouldYield(civ,[civ,c],10),false,'sem procurado');
    c.z=20;assert.equal(PD.shouldYield(civ,[civ,c],60),false,'viatura à frente');
    c.z=-20;c._dispatchEngaged=false;assert.equal(PD.shouldYield(civ,[civ,c],60),false);
    c._dispatchEngaged=true;
    assert.equal(PD.shouldYield({...civ,scriptedDrive:{}},[c],60),false,'missão não encosta');
    const y=PD.yieldControls(civ,{up:true,down:false});
    assert.equal(y.up,false);assert.equal(y.down,true);
});
function world(){
    const player={x:0,z:0,speed:0,heading:0,damage:0,bodyStyle:'muscle',root:{parent:{}}};
    const rival={x:30,z:0,speed:0,heading:0,damage:0,bodyStyle:'muscle',maxSpeed:44,root:{parent:{}},name:'RIVAL'};
    const spots=[];for(let i=-6;i<=6;i++)for(let j=-6;j<=6;j++)spots.push({lx:i*80+4,lz:j*80,x:i*80+10,z:j*80});
    const game={mode:'driving',playerCar:player,vehicles:[player,rival],city:{}};
    return {player,rival,game,ow:{game,places:[],playerPos:()=>({x:player.x,z:player.z}),
        pickSpot(f,a,b,ex){return spots.find(s=>{const d=Math.hypot(s.lx-f.x,s.lz-f.z);return d>=a&&d<=b&&s!==ex;})||null;}}};
}
test('corrida: rival segue rota pelas ruas; jogador vence passando os 4 checkpoints',()=>{
    const w=world();const r=SA.build(w.ow,'corrida');
    assert(r.ok,r.error);const job=r.job;
    assert.equal(job.stages.length,4);
    const sd=w.rival.scriptedDrive;
    assert(sd&&sd.waypoints.length>=4&&sd.waitSeconds===3,'largada com contagem de 3 s');
    assert(sd.maxSpeed>=24&&sd.maxSpeed<=31);
    const st=SA.raceStanding(job,{x:0,z:0});assert(st.me>0&&st.rival>0);
    for(const s of job.stages){w.player.x=s.target.x;w.player.z=s.target.z;w.player.speed=25;
        const e=SA.update(w.ow,job,.1).event;}
    assert.equal(job.index,4);
    SA.release(job);
    assert.equal(w.rival.scriptedDrive,undefined,'rival volta ao trânsito normal');
});
test('corrida: rival chegando antes = derrota',()=>{
    const w=world();const {job}=SA.build(w.ow,'corrida');
    w.rival.scriptedDrive.done=true;
    assert.equal(SA.update(w.ow,job,.1).event,'fail');
});
test('corrida sem adversário por perto é recusada',()=>{
    const w=world();w.game.vehicles=[w.player];
    assert.equal(SA.build(w.ow,'corrida').ok,false);
});
test('perfis de dirigibilidade distintos por carroceria',()=>{
    const H=OW.HANDLING;
    const keys=['muscle','truck','bus','limo','motorcycle','police'];
    const pairs=new Set(keys.map(k=>H[k].brake+'/'+H[k].grip));
    assert.equal(pairs.size,keys.length);
    assert(H.motorcycle.grip>H.muscle.grip&&H.truck.brake<H.muscle.brake&&H.bus.grip<H.truck.grip);
    assert.equal(OW.handlingFor({isPolice:true,bodyStyle:'muscle'}),H.police);
    assert.equal(OW.handlingFor({bodyStyle:'??'}),H.muscle);
    const phys=read('js/physics/arcade-dynamics.js');
    assert(phys.includes('clamp(vehicle.brakeMultiplier, 0.7, 1.5)'));
    assert(phys.includes('clamp(vehicle.gripMultiplier, 0.7, 1.4)'));
});
test('IA e motor usam o despacho; script carregado antes do motor',()=>{
    const ai=read('js/traffic/traffic-ai.js'),eng=read('js/engine/driver2-game-engine.js'),html=read('index.html');
    assert(ai.includes('DriverPoliceDispatch.responds(car,playerPos,felony)'));
    assert(eng.includes('DriverPoliceDispatch.shouldYield('));
    assert(eng.includes('DriverPoliceDispatch.radio('));
    assert(html.indexOf('police-dispatch.js')<html.indexOf('driver2-game-engine.js'));
});

test('rota do rival descarta o cruzamento que ficou para trás',()=>{
    const from={x:-43,z:-84};
    const path=[{x:-80,z:-80},{x:0,z:-80},{x:0,z:0}];
    assert.deepEqual(SA.trimPath(path,from).map(n=>n.x),[0,0]);
    const ahead=[{x:0,z:-80},{x:80,z:-80}];
    assert.deepEqual(SA.trimPath(ahead,{x:-60,z:-84}).map(n=>n.x),[0,80],'nó à frente é mantido');
});
test('vigia replaneja rival parado e o declara fora após 3 falhas',()=>{
    const w=world();const {job}=SA.build(w.ow,'corrida');
    const sd=w.rival.scriptedDrive;sd.waitSeconds=0;w.rival.speed=0;
    SA.watchRival(w.ow,job,.1);                       // referência de progresso
    SA.watchRival(w.ow,job,2);assert.equal(job.rivalReplans||0,0,'2 s ainda não');
    SA.watchRival(w.ow,job,2.5);assert.equal(job.rivalReplans,1,'4 s sem progresso');
    assert.equal(sd.index,0);
    // Sem rota possível: 3 falhas → abandona; jogador não perde.
    w.ow.game.city=null;
    const realPlan=SA.racePath;SA.racePath=()=>null;
    for(let i=0;i<3;i++){SA.watchRival(w.ow,job,.1);SA.watchRival(w.ow,job,4.1);}
    SA.racePath=realPlan;
    assert.equal(job.rivalOut,true);assert.equal(w.rival.scriptedDrive,undefined);
    assert.equal(SA.raceStanding(job,{x:0,z:0}).out,true);
});

test('rádio desengaja todas as viaturas quando o procurado zera',()=>{
    const a=cop(10),b=cop(20);a._dispatchEngaged=b._dispatchEngaged=true;
    PD.radio({},[a,b],new Map(),{x:0,z:0},5,.1);
    assert.equal(a._dispatchEngaged,false);assert.equal(b._dispatchEngaged,false);
});

test('A* evita trecho engarrafado e parte do cruzamento atrás do carro',()=>{
    const N={STEP:80,LIMIT:320,plan:(c,a,b)=>[{x:0,z:0},{x:b.x,z:b.z}],
        edge:()=>true};
    const S=vm.runInNewContext(read('js/gameplay/driver-side-activities.js')+'\nDriverSideActivities',
        {Math,Number,String,Infinity,DriverPursuitNavigation:N,Map,Set});
    assert.equal(S.edgeKeyAt(1,-30),'0,-80|0,0');
    assert.equal(S.edgeKeyAt(-30,2),'-80,0|0,0');
    const avoid=new Set([S.edgeKeyAt(1,-30)]);
    // Carro em (1,-30) indo para o norte (+Z); destino ao norte em (0,160).
    const p=S.planAvoiding({roadExtent:320},{x:1,z:-30,heading:0},{x:0,z:160},avoid);
    assert(p&&p.keepFirst);
    assert.deepEqual([p[0].x,p[0].z],[0,-80],'começa no cruzamento de trás');
    for(let i=1;i<p.length-1;i++)
        assert(!avoid.has(S.edgeKey(p[i-1],p[i])),'nunca usa o trecho engarrafado');
    assert(p.length>4,'contorna pela quadra vizinha');
});

test('R91: desbloqueio gradual por campanha, sem tirar o que o jogador já tem',()=>{
    const OWc=vm.runInNewContext(read('js/gameplay/driver-open-world.js')+'\nDriverOpenWorld',
        {Math,Date,JSON,Number,String,Object,Array,Set,Map,DriverSideActivities:SA,DriverEconomy:{}});
    const state={claims:[],stats:{},vehicles:[],properties:{}};
    const self={game:{completedMissions:new Set(),chapterProgress:{regionalCompleted:new Set(),chicagoComplete:false},
            homeSave:{read:()=>null}},
        economy:{state,owns:id=>!!state.properties[id]}};
    const lock=(k,id)=>OWc.prototype.lockReason.call({...self,progress:()=>OWc.prototype.progress.call(self)},k,id);
    assert.equal(lock('jobs','taxi'),null,'táxi livre desde o início');
    assert.match(lock('jobs','contrarrelogio'),/2 missões/);
    assert.match(lock('jobs','corrida'),/5 missões/);
    assert.match(lock('properties','hav-oficina'),/Havana/);
    assert.match(lock('dealer','sport'),/5 missões/);
    self.game.completedMissions=new Set(['story_tipoff','story_witness']);
    assert.equal(lock('jobs','contrarrelogio'),null);
    assert.notEqual(lock('jobs','corrida'),null);
    state.claims.push('mission:story_train','mission:story_drop','mission:story_safehouse');
    assert.equal(lock('jobs','corrida'),null,'recibos de recompensa contam progresso');
    // Saves antigos: quem já fez/possui não perde.
    self.game.completedMissions=new Set();state.claims.length=0;
    state.stats.done_fuga=1;assert.equal(lock('jobs','fuga'),null);
    state.properties['veg-luxo']={};assert.equal(lock('properties','veg-luxo'),null);
    self.game.chapterProgress.chicagoComplete=true;assert.equal(lock('properties','hav-oficina'),null);
});
