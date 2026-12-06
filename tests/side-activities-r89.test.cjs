'use strict';
/** R89 — CP07 atividades modulares, CP12 rota/estrelas, colecionáveis. */
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
const SA=vm.runInNewContext(read('js/gameplay/driver-side-activities.js')+'\nDriverSideActivities',{Math,Number,String,Infinity});
const ctx={Math,Date,JSON,Number,String,Object,Array,Set,Map,DriverSideActivities:SA,
    DriverEconomy:vm.runInNewContext(read('js/gameplay/driver-economy.js')+'\nDriverEconomy',{Math,Date,JSON,Number,String,Object,Array})};
const OW=vm.runInNewContext(read('js/gameplay/driver-open-world.js')+'\nDriverOpenWorld',ctx);

function car(extra={}){return {x:0,z:0,speed:0,heading:0,damage:0,bodyStyle:'muscle',
    root:{parent:{}},updateTransform(){},...extra};}
function world(extra={}){
    const player=car();
    const game={mode:'driving',playerCar:player,vehicles:[player],felony:0,missionActive:false,
        missionType:'freeroam',...extra};
    const spots=[];
    for(let i=-6;i<=6;i++)for(let j=-6;j<=6;j++)spots.push({x:i*80+10,z:j*80+24,lx:i*80+4,lz:j*80+24,heading:0});
    const ow={game,places:[],playerPos:()=>({x:game.mode==='driving'?game.playerCar.x:0,z:game.mode==='driving'?game.playerCar.z:0}),
        pickSpot(from,min,max,ex){const p=spots.filter(s=>{const d=Math.hypot(s.lx-from.x,s.lz-from.z);return d>=min&&d<=max&&s!==ex;});return p[0]||null;}};
    return {ow,game,player};
}
const drive=(w,t)=>{w.player.x=t.x;w.player.z=t.z;w.player.speed=0;};
function run(w,job,dt=.1,n=40){let r={};for(let i=0;i<n;i++){r=SA.update(w.ow,job,dt);if(r.event)return r;}return r;}

test('14 atividades registradas, cada uma com condição, objetivo, dificuldade e recompensa',()=>{
    assert.equal(SA.ORDER.length,14);
    for(const k of SA.ORDER){
        const d=SA.DEF[k];
        assert(d&&d.label&&d.desc&&d.icon,k);
        assert(d.difficulty>=1&&d.difficulty<=3,k);
        assert(SA.pay(k,200,10)>0,k);
        assert(['car','taxi','any','motorcycle','truck','limo'].includes(d.need),k);
    }
});
test('requisitos de veículo por atividade',()=>{
    const w=world();
    assert.match(SA.requirement(w.game,'taxi'),/táxi/,'R94: táxi exige um táxi');
    w.game.playerCar.isTaxi=true;
    assert.equal(SA.requirement(w.game,'taxi'),null);
    assert.equal(SA.requirement(w.game,'turismo'),null);
    w.game.playerCar.isTaxi=false;
    assert.match(SA.requirement(w.game,'pizza'),/moto/);
    assert.match(SA.requirement(w.game,'guincho'),/van|caminhonete/);
    assert.match(SA.requirement(w.game,'vip'),/limusine/);
    w.game.mode='on_foot';
    assert.equal(SA.requirement(w.game,'recuperacao'),null,'recuperação começa a pé');
    assert.match(SA.requirement(w.game,'taxi'),/Entre/);
});
test('táxi: busca, entrega, e conclusão só parando no ponto',()=>{
    const w=world();const {job}=SA.build(w.ow,'taxi');
    assert.equal(job.stages.length,2);
    w.player.x=job.stages[0].target.x+30;w.player.z=job.stages[0].target.z;
    assert.equal(run(w,job).event,undefined,'longe não conclui');
    drive(w,job.stages[0].target);w.player.speed=10;
    assert.equal(run(w,job,.1,5).event,undefined,'em movimento não embarca');
    w.player.speed=0;
    assert.equal(run(w,job).event,'stage');
    drive(w,job.stages[1].target);
    assert.equal(run(w,job).event,'done');
});
test('derrotas: tempo esgotado, abandono e veículo destruído',()=>{
    let w=world();let {job}=SA.build(w.ow,'taxi');
    job.timeLeft=.05;assert.equal(SA.update(w.ow,job,.1).event,'fail');
    w=world();({job}=SA.build(w.ow,'taxi'));w.game.mode='on_foot';
    assert.equal(run(w,job,1,13).event,'fail');
    w=world();({job}=SA.build(w.ow,'taxi'));w.player.damage=100;
    assert.equal(SA.update(w.ow,job,.1).event,'fail');
});
test('contrarrelógio: 5 checkpoints sem parar, cronômetro único',()=>{
    const w=world();const {job}=SA.build(w.ow,'contrarrelogio');
    assert.equal(job.stages.length,5);
    const t0=job.timeLeft;
    for(let i=0;i<5;i++){
        drive(w,job.stages[i].target);w.player.speed=25;
        const r=SA.update(w.ow,job,.1);
        assert.equal(r.event,i<4?'stage':'done');
    }
    assert(job.timeLeft<t0&&job.timeLeft>t0-1,'o tempo não é reiniciado entre checkpoints');
});
test('recuperação: carro alvo fica parado, entrar nele avança, entregar conclui',()=>{
    const target=car({x:150,z:20,speed:6,name:'SEDAN AZUL'});
    const w=world();w.game.vehicles.push(target);
    const {job}=SA.build(w.ow,'recuperacao');
    assert.equal(target.missionParked,true);
    w.game.playerCar=target;
    assert.equal(SA.update(w.ow,job,.1).event,'stage');
    assert.equal(job.car,target);assert.equal(target.missionParked,false);
    drive({player:target},job.stages[1].target);
    assert.equal(run({...w,player:target},job).event,'done');
});
test('guincho: engata devagar e reboca o carro atrás do guincho',()=>{
    const broken=car({x:120,z:24});
    const w=world();w.player.bodyStyle='truck';w.game.vehicles.push(broken);
    w.ow.places=[{type:'oficina',lane:{x:-300,z:24}}];
    const {job}=SA.build(w.ow,'guincho');
    assert(broken.damage>=55&&broken.missionParked);
    w.player.x=broken.x+5;w.player.z=broken.z;
    assert.equal(run(w,job).event,'stage');
    assert.equal(broken._cp07Towed,true);
    w.player.x=0;w.player.z=0;w.player.heading=0;
    SA.updateTow(w.game,job);
    assert(Math.abs(broken.z+7.5)<1e-9);assert(Math.abs(broken.x)<1e-9);
    SA.release(job);assert.equal(broken.missionParked,false);
});
test('perseguição exige dano real no suspeito; fuga exige perder a polícia',()=>{
    const suspect=car({x:120,z:0,speed:8});
    let w=world();w.game.vehicles.push(suspect);
    let {job}=SA.build(w.ow,'perseguicao');
    assert.equal(SA.update(w.ow,job,.1).event,undefined);
    suspect.damage=40;assert.equal(SA.update(w.ow,job,.1).event,'done');
    w=world();({job}=SA.build(w.ow,'fuga'));
    assert(w.game.felony>=70);
    assert.equal(run(w,job,1,10).event,undefined,'ainda procurado');
    w.game.felony=0;
    assert.equal(run(w,job,.5,4).event,'done');
});
test('drift soma pontos só derrapando; estacionamento exige alinhamento',()=>{
    let w=world();let {job}=SA.build(w.ow,'drift');
    w.player.speed=20;
    assert.equal(run(w,job,.1,50).event,undefined);
    w.player.isDrifting=true;
    assert.equal(run(w,job,.1,400).event,'done');
    w=world();({job}=SA.build(w.ow,'estacionamento'));
    const st=job.stages[0];drive(w,st.target);
    w.player.heading=st.heading+1.2;
    assert.equal(run(w,job,.1,20).event,undefined,'torto não vale');
    w.player.heading=st.heading+Math.PI; // de ré também vale
    assert.equal(run(w,job,.1,20).event,'done');
});
test('VIP e ambulância perdem valor com batidas',()=>{
    const w=world();w.player.bodyStyle='limo';
    const {job}=SA.build(w.ow,'vip');
    w.player.damage=20;SA.update(w.ow,job,.1);
    assert(job.quality<.6);
    assert(SA.pay('vip',300,10,job.quality)<SA.pay('vip',300,10,1));
});
test('estrelas de procurado e comprimento de rota',()=>{
    assert.equal(OW.wantedStars(0),0);assert.equal(OW.wantedStars(1),1);
    assert.equal(OW.wantedStars(41),3);assert.equal(OW.wantedStars(100),5);
    assert.equal(OW.wantedStars(NaN),0);
    assert.equal(OW.pathLength([{x:0,z:80},{x:80,z:80}],{x:0,z:0}),160);
});
test('colecionáveis: determinísticos, espaçados e longe dos estabelecimentos',()=>{
    const all=[];
    for(let i=0;i<40;i++)all.push({x:i*37%500-250,z:i*53%500-250,d:i*10});
    const places=[{x:all[39].x,z:all[39].z}];
    const a=OW.pickCollectibles(all,places,6),b=OW.pickCollectibles([...all].reverse(),places,6);
    assert.deepEqual(a.map(c=>c.x+':'+c.z),b.map(c=>c.x+':'+c.z));
    for(const c of a){
        assert(Math.hypot(c.x-places[0].x,c.z-places[0].z)>=45);
        for(const o of a)if(o!==c)assert(Math.hypot(c.x-o.x,c.z-o.z)>=120);
    }
});
test('estatísticas por atividade sobrevivem ao recarregamento',()=>{
    const E=ctx.DriverEconomy;
    const s=E.sanitize({version:1,balance:10,stats:{jobsDone:3,done_taxi:2,collected:4,hack:9,'done_X!':1}});
    assert.equal(s.stats.jobsDone,3);assert.equal(s.stats.done_taxi,2);assert.equal(s.stats.collected,4);
    assert.equal(s.stats.hack,undefined);assert.equal(s.stats['done_X!'],undefined);
});
