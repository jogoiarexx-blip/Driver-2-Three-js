'use strict';
/** CP04/CP05/CP06/CP07/CP14 — testes de lógica sem navegador. */
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
const Economy=vm.runInNewContext(read('js/gameplay/driver-economy.js')+'\nDriverEconomy',
    {Math,Date,JSON,Number,String,Object,Array});
const ctx={Math,Date,JSON,Number,String,Object,Array,Set,Map,DriverEconomy:Economy,
    DriverTannerGarage:vm.runInNewContext(read('js/gameplay/tanner-garage.js')+'\nDriverTannerGarage',{Math,JSON,Number,String})};
ctx.DriverSideActivities=vm.runInNewContext(read('js/gameplay/driver-side-activities.js')+'\nDriverSideActivities',{Math,Number,String,Infinity});
const OpenWorld=vm.runInNewContext(read('js/gameplay/driver-open-world.js')+'\nDriverOpenWorld',ctx);
const Graphics=vm.runInNewContext(read('js/render/driver-graphics-quality.js')+'\nDriverGraphicsQuality',{Math,JSON,Number});
function storage(){
    const m=new Map();
    return {m,getItem:k=>m.has(k)?m.get(k):null,setItem:(k,v)=>m.set(k,String(v))};
}

test('economia começa com $500 e mostra o saldo formatado',()=>{
    const e=new Economy(storage());
    assert.equal(e.balance,500);
    assert.equal(Economy.format(1234567),'$1.234.567');
});
test('débito sem saldo e valores inválidos são recusados',()=>{
    const e=new Economy(storage());
    assert.equal(e.debit(501).ok,false);
    for(const bad of [-1,0,NaN,Infinity,'abc',null,1e12])
        assert.equal(e.debit(bad).ok,false,String(bad));
    assert.equal(e.balance,500);
    assert.equal(e.debit(200,'x').ok,true);
    assert.equal(e.balance,300);
});
test('recompensa com o mesmo id nunca paga duas vezes, mesmo após recarregar',()=>{
    const s=storage();
    const a=new Economy(s);
    assert.equal(a.claimReward('mission:story_tipoff',1500).ok,true);
    assert.equal(a.claimReward('mission:story_tipoff',1500).ok,false);
    const b=new Economy(s);
    assert.equal(b.balance,2000);
    assert.equal(b.claimReward('mission:story_tipoff',1500).ok,false);
    assert.equal(b.balance,2000);
});
test('histórico de transações é persistido e limitado',()=>{
    const s=storage();const e=new Economy(s);
    for(let i=0;i<200;i++)e.credit(1,'t'+i);
    assert.equal(e.state.transactions.length,Economy.MAX_TX);
    assert.equal(new Economy(s).state.transactions.length,Economy.MAX_TX);
});
test('save corrompido usa a cópia de segurança; ambos corrompidos começam do zero',()=>{
    const s=storage();const e=new Economy(s);
    e.credit(100);e.credit(50);            // backup = estado com 600
    s.setItem(Economy.KEY,'{quebrado');
    const r=new Economy(s);
    assert.equal(r.recovered,true);
    assert.equal(r.balance,600);
    s.setItem(Economy.BACKUP_KEY,'{"version":1,"balance":-5}');
    assert.equal(new Economy(s).balance,500);
});
test('sanitize rejeita saldo negativo e limita campos estranhos',()=>{
    assert.equal(Economy.sanitize({version:1,balance:-1}),null);
    assert.equal(Economy.sanitize({version:9,balance:5}),null);
    const s=Economy.sanitize({version:1,balance:10.6,properties:{'../x':{},'ok-id':{price:5}},
        upgrades:{engine:9},fuel:999});
    assert.equal(s.balance,11);
    assert.deepEqual(Object.keys(s.properties),['ok-id']);
    assert.equal(s.upgrades.engine,3);
    assert.equal(s.fuel,100);
});
test('propriedade: compra única, venda a 60% e renda periódica limitada',()=>{
    const e=new Economy(storage());e.credit(20000);
    const cat=OpenWorld.propertyCatalog();
    const r=cat['chi-restaurante'];
    assert.equal(e.buyProperty(r).ok,true);
    assert.equal(e.buyProperty(r).ok,false);
    for(let i=0;i<20;i++)e.tickIncome(4,cat,4);
    assert.equal(e.state.properties[r.id].pendingIncome,r.income*5);
    assert.equal(e.tickIncome(99,cat).valueOf(),0,'dt absurdo ignorado');
    const before=e.balance;
    assert.equal(e.collectIncome(r).ok,true);
    assert.equal(e.balance,before+r.income*5);
    assert.equal(e.collectIncome(r).ok,false);
    assert.equal(e.sellProperty(r).ok,true);
    assert.equal(e.owns(r.id),false);
});
test('preços iniciais de propriedades seguem o documento',()=>{
    const price=Object.fromEntries(OpenWorld.PROPERTIES.map(p=>[p.kind+':'+p.price,1]));
    for(const k of ['garagem:2500','casa:5000','garagem:8000','restaurante:12000',
        'oficina:15000','taxi:25000','concessionaria:40000','luxo:75000'])
        assert(price[k],k);
    const ids=OpenWorld.PROPERTIES.map(p=>p.id);
    assert.equal(new Set(ids).size,ids.length,'ids persistentes únicos');
});
test('combustível: consumo opcional, nunca negativo, abastecimento cobrado',()=>{
    const e=new Economy(storage());
    for(let i=0;i<100000;i++)e.burnFuel(50);
    assert.equal(e.state.fuel,0);
    assert.equal(e.refuelCost(3),300);
    assert.equal(e.refuel(3).ok,true);
    assert.equal(e.state.fuel,100);
    e.setFuelEnabled(false);e.burnFuel(50);
    assert.equal(e.state.fuel,100);
});
test('recompensas de missão e pagamento de trabalhos são positivos e coerentes',()=>{
    assert.equal(OpenWorld.missionReward('freeroam'),0);
    assert(OpenWorld.missionReward('story_tipoff')>0);
    assert(OpenWorld.missionReward('story_rio_jericho')>OpenWorld.missionReward('story_tipoff'));
    assert(OpenWorld.jobPay('taxi',300,20)>OpenWorld.jobPay('taxi',100,20));
    assert.equal(OpenWorld.jobPay('nada',100,0),0);
    assert(OpenWorld.jobTime(400)>OpenWorld.jobTime(100));
});
test('concessionária oferece carrocerias e físicas diferentes',()=>{
    const styles=new Set(OpenWorld.DEALER.map(d=>d.bodyStyle+'|'+(d.uploadedModel||'')));
    assert(styles.size>=6);
    const speeds=new Set(OpenWorld.DEALER.map(d=>d.maxSpeed));
    assert(speeds.size>=6);
    for(const d of OpenWorld.DEALER)
        assert(ctx.DriverTannerGarage.sanitize({...d,color:0xff0000}),d.model);
});
test('garagem amplia capacidade sem descartar carros salvos',()=>{
    const G=ctx.DriverTannerGarage,s=storage();
    s.setItem(G.KEY,JSON.stringify({version:1,cars:Array.from({length:8},(_,i)=>(
        {name:'C'+i,color:1,bodyStyle:'muscle'}))}));
    const g=new G(s);
    assert.equal(g.cars.length,8,'carros além de 5 preservados');
    assert.equal(g.canStore({}),false);
    g.setCapacity(10);
    assert.equal(g.canStore({}),true);
    assert.equal(g.setCapacity(999),G.HARD_LIMIT);
    assert.equal(g.setCapacity(1),G.MAX_CARS);
});
test('posicionamento rejeita prédios, água e respeita espaçamento',()=>{
    const city={sidewalkGrid:new Set(['40:-40','120:-40','40:40','200:-40']),
        isWaterAt:(x,z)=>x>190,isPointBlocked:(x,z,r=0)=>Math.abs(x-40)<16+r&&Math.abs(z+40)<16+r,
        interiorArea:()=>false,getGroundHeightAt:()=>0};
    const {picked,all}=OpenWorld.resolveSpots(city,{x:0,z:0},20,40);
    assert(all.length>0);
    for(const p of all)assert(!city.isWaterAt(p.x,p.z)&&!city.isWaterAt(p.lx,p.lz));
    for(const a of picked)for(const b of picked)
        if(a!==b)assert(Math.hypot(a.x-b.x,a.z-b.z)>=40);
    // Calçada com prédio atrás (fachada) vem antes de terreno vazio.
    assert.equal(picked[0].front,true);
});
test('presets gráficos: quatro níveis em ordem crescente de custo',()=>{
    const P=Graphics.ORDER.map(k=>Graphics.PRESETS[k]);
    assert.deepEqual([...Graphics.ORDER],['muito_baixo','baixo','medio','alto']);
    for(let i=1;i<P.length;i++){
        assert(P[i].pixelRatio>=P[i-1].pixelRatio);
        assert(P[i].vehicleLod>P[i-1].vehicleLod);
        assert(P[i].far>=P[i-1].far);
        assert(P[i].pedCull>P[i-1].pedCull);
    }
    assert.equal(P[0].shadows,false);assert.equal(P[1].shadows,false);
    assert.equal(Graphics.autoPreset({coarse:true,deviceMemory:2}),'muito_baixo');
    assert.equal(Graphics.autoPreset({coarse:true,deviceMemory:8,cores:8}),'baixo');
    assert.equal(Graphics.autoPreset({coarse:false,deviceMemory:8,cores:8}),'medio');
    assert.equal(Graphics.read({getItem:()=>'{"preset":"xx"}'}),null);
    assert.equal(Graphics.read({getItem:()=>'{"preset":"alto"}'}),'alto');
});
test('resolução dinâmica: cai rápido com FPS baixo e sobe com histerese',()=>{
    const p=Graphics.PRESETS.baixo;
    const s={scale:1,slow:0,fast:0};
    const down=Graphics.nextScale(s,30,p,60);
    assert(down<1&&down>=p.minPixelRatio);s.scale=down;
    let up=null;
    for(let i=0;i<2;i++)assert.equal(Graphics.nextScale(s,90,p,60),null,'não sobe na 1ª/2ª janela');
    up=Graphics.nextScale(s,90,p,60);
    assert(up>down);
    s.scale=p.minPixelRatio;
    assert.equal(Graphics.nextScale(s,5,p,60),null,'nunca abaixo do mínimo');
});
test('LOD de veículos: jogador nunca simplificado; distantes viram volume/ocultos',()=>{
    const mk=(x,extra={})=>{
        const child={visible:true};
        return {x,z:0,root:{visible:true,add(){} },chassisTilt:{visible:true,children:[child]},
            wheels:[],color:0xff0000,bodyStyle:'muscle',...extra,_child:child};
    };
    const player=mk(5),near=mk(20),mid=mk(150),far=mk(500);
    const game={_graphicsQuality:Graphics.PRESETS.baixo,camera:{position:{x:0,z:0}},
        playerCar:player,vehicles:[player,near,mid,far]};
    // proxyFor usa THREE; substituir por objeto simples.
    Graphics.proxyFor=v=>v._lodProxy||(v._lodProxy={visible:false});
    Graphics.updateVehicleLOD(game,1);
    assert.equal(player._lodLevel||0,0);
    assert.equal(near._lodLevel,0);assert.equal(near._child.visible,true);
    assert.equal(mid._lodLevel,1);assert.equal(mid._child.visible,false);
    assert.equal(mid._lodProxy.visible,true);
    assert.equal(far._lodLevel,2);assert.equal(far.root.visible,false);
    // Voltar a aproximar restaura exatamente a malha completa.
    mid.x=10;far.x=10;
    Graphics.updateVehicleLOD(game,1e9);
    assert.equal(mid._child.visible,true);assert.equal(far.root.visible,true);
    assert.equal(far._child.visible,true);
});
test('motor e HTML carregam os novos módulos e mantêm saves antigos',()=>{
    const html=read('index.html'),engine=read('js/engine/driver2-game-engine.js');
    assert(html.indexOf('driver-economy.js')<html.indexOf('driver-open-world.js'));
    assert(html.indexOf('driver-open-world.js')<html.indexOf('driver2-game-engine.js'));
    assert(html.includes('driver-graphics-quality.js'));
    assert(html.includes('id="driver-graphics-preset"'));
    assert(engine.includes('this.openWorld?.onMissionComplete(finishedType)'));
    assert(engine.includes('this.openWorld?.onMainMissionStart(type)'));
    // A economia usa chave própria: o save da casa continua com o mesmo formato.
    assert(!read('js/gameplay/home-save.js').includes('economy'));
});

test('CP100: reconstruir empresas só uma vez por frota e cidade',()=>{
    const game={currentCityKey:'chicago',city:{ready:true,cityGroup:{}},vehicles:[{}]};
    const world=Object.create(OpenWorld.prototype);
    let builds=0,spawns=0;
    Object.assign(world,{game,rebuildCity(){
        builds++;this.cityKey=game.currentCityKey;this.cityGroup=game.city.cityGroup;
        this.spawnCompanyVehicles();
    },spawnCompanyVehicles(){spawns++;}});
    world.ensureCompanyFleet();
    world.ensureCompanyFleet();
    game.vehicles=[{}];
    world.ensureCompanyFleet();
    world.ensureCompanyFleet();
    assert.equal(builds,1);
    assert.equal(spawns,2);
    game.city.cityGroup={};
    world.ensureCompanyFleet();
    assert.equal(builds,2);
    assert.equal(spawns,3);
});
