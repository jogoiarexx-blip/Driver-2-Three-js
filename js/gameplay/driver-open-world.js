/**
 * CP05 / CP06 / CP07 / CP12 — Mundo aberto: comércio, propriedades,
 * trabalhos secundários, HUD de dinheiro e marcadores no radar.
 *
 * Tudo é posicionado em pontos VALIDADOS da cidade atual: calçada junto a
 * uma faixa de rua livre (sem prédio, sem água, sem desnível). Nada é
 * fachada: cada marcador abre um painel com serviços que alteram o carro,
 * o saldo, a garagem ou iniciam um trabalho.
 *
 * Integração com a campanha: trabalhos secundários só começam em passeio
 * livre e são cancelados (sem pagamento nem penalidade) quando uma missão
 * principal começa ou a cidade muda. Nenhum estado de campanha é alterado.
 */
class DriverOpenWorld {
    static BUSINESS={
        oficina:{label:'Oficina Mecânica',icon:'🔧',color:0xf97316,radar:'#fb923c',
            filter:'oficinas'},
        concessionaria:{label:'Concessionária',icon:'🚗',color:0x22d3ee,radar:'#22d3ee',
            filter:'concessionarias'},
        posto:{label:'Posto de Combustível',icon:'⛽',color:0xfacc15,radar:'#facc15',
            filter:'postos'},
        restaurante:{label:'Restaurante',icon:'🍔',color:0xf43f5e,radar:'#fb7185',
            filter:'restaurantes'},
        loja:{label:'Loja de Conveniência',icon:'🛒',color:0xa3e635,radar:'#a3e635',
            filter:'restaurantes'},
        taxi:{label:'Ponto de Táxi',icon:'🚕',color:0xfacc15,radar:'#fde047',filter:'servicos'},
        hospital:{label:'Hospital',icon:'🏥',color:0xf8fafc,radar:'#f1f5f9',filter:'servicos'},
        delegacia:{label:'Delegacia',icon:'🚔',color:0x3b82f6,radar:'#60a5fa',filter:'servicos'},
        transportadora:{label:'Transportadora',icon:'📦',color:0xf59e0b,radar:'#fbbf24',filter:'servicos'},
        clube:{label:'Clube de Corridas',icon:'🏁',color:0xf97316,radar:'#fb923c',filter:'servicos'}
    };
    static BUSINESS_ORDER=['oficina','posto','restaurante','concessionaria','loja',
        'taxi','hospital','delegacia','transportadora','clube'];
    /**
     * R94 — quem oferece cada trabalho. Nada de "central": o painel só mostra
     * o que o local onde você está oferece. Trabalhos de VEÍCULO começam
     * dentro do veículo certo, com a tecla X (ou LB+RB no controle).
     */
    static JOB_GIVERS={
        oficina:['guincho'],concessionaria:['recuperacao'],hospital:['ambulancia'],
        delegacia:['perseguicao'],clube:['corrida','contrarrelogio','drift','fuga'],
        restaurante:['estacionamento']
    };
    static VEHICLE_JOBS={taxi:['taxi','turismo'],motorcycle:['pizza'],truck:['transporte'],limo:['vip']};
    /** Veículo da empresa estacionado em frente ao local. */
    static COMPANY_VEHICLES={
        taxi:{name:'TÁXI DA EMPRESA',color:0xeab308,bodyStyle:'muscle',maxSpeed:48,accel:26,isTaxi:true},
        restaurante:{name:'MOTO DE ENTREGA',color:0xdc2626,bodyStyle:'motorcycle',maxSpeed:44,accel:30},
        transportadora:{name:'VAN DA TRANSPORTADORA',color:0xf5f5f4,bodyStyle:'truck',maxSpeed:40,accel:22},
        hospital:{name:'AMBULÂNCIA',color:0xf8fafc,bodyStyle:'truck',maxSpeed:46,accel:26},
        oficina:{name:'GUINCHO DA OFICINA',color:0xf97316,bodyStyle:'truck',maxSpeed:40,accel:22}
    };
    static isTaxi(v){return !!v&&(v.isTaxi===true||/T[ÁA]XI/i.test(String(v.name||'')));}
    /** Trabalhos que o veículo atual oferece (tecla X). */
    static vehicleJobs(car){
        if(!car||car.isPolice)return [];
        const out=[];
        if(DriverOpenWorld.isTaxi(car))out.push(...DriverOpenWorld.VEHICLE_JOBS.taxi);
        const extra=DriverOpenWorld.VEHICLE_JOBS[car.bodyStyle];
        if(extra&&car.bodyStyle!=='muscle')out.push(...extra);
        return out;
    }
    /** Preços iniciais do documento de design (CP06). */
    static PROPERTIES=[
        {id:'chi-garagem-pequena',city:'chicago',name:'Garagem pequena (Chicago)',kind:'garagem',price:2500,income:0,garageSlots:2,save:false},
        {id:'chi-casa-simples',city:'chicago',name:'Casa simples (Chicago)',kind:'casa',price:5000,income:0,garageSlots:1,save:true},
        {id:'chi-restaurante',city:'chicago',name:'Restaurante (Chicago)',kind:'restaurante',price:12000,income:150,garageSlots:0,save:false,contract:'pizza'},
        {id:'chi-taxi',city:'chicago',name:'Empresa de táxi (Chicago)',kind:'taxi',price:25000,income:320,garageSlots:2,save:false,contract:'taxi'},
        {id:'hav-garagem-ampliada',city:'havana',name:'Garagem ampliada (Havana)',kind:'garagem',price:8000,income:0,garageSlots:4,save:true},
        {id:'hav-oficina',city:'havana',name:'Oficina (Havana)',kind:'oficina',price:15000,income:200,garageSlots:1,save:false,discount:.5},
        {id:'veg-concessionaria',city:'vegas',name:'Concessionária (Las Vegas)',kind:'concessionaria',price:40000,income:520,garageSlots:3,save:false},
        {id:'veg-luxo',city:'vegas',name:'Propriedade de luxo (Las Vegas)',kind:'luxo',price:75000,income:0,garageSlots:5,save:true},
        {id:'rio-casa-simples',city:'rio',name:'Casa simples (Rio)',kind:'casa',price:5000,income:0,garageSlots:1,save:true},
        {id:'rio-restaurante',city:'rio',name:'Restaurante (Rio)',kind:'restaurante',price:12000,income:150,garageSlots:0,save:false,contract:'transporte'}
    ];
    /** Modelos com carrocerias e físicas diferentes (CP08 parcial). */
    static DEALER=[
        {model:'sedan78',name:'SEDÃ 1978',bodyStyle:'muscle',uploadedModel:null,maxSpeed:46,accel:22,price:1800,info:'Econômico, estável, aceleração baixa.'},
        {model:'pickup-old',name:'CAMINHONETE ANTIGA',bodyStyle:'truck',uploadedModel:'pickup-old',maxSpeed:42,accel:20,price:1500,info:'Pesada, aceita cargas da transportadora.'},
        {model:'moto',name:'MOTOCICLETA 350',bodyStyle:'motorcycle',uploadedModel:'motorcycle',maxSpeed:58,accel:40,price:2200,info:'Ágil; exigida nas entregas de pizza.'},
        {model:'cargo-van',name:'FURGÃO DE ENTREGAS',bodyStyle:'truck',uploadedModel:'cargo-van',maxSpeed:40,accel:18,price:2800,info:'Grande capacidade para mercadorias.'},
        {model:'pickup-new',name:'CAMINHONETE NOVA',bodyStyle:'truck',uploadedModel:'pickup-new',maxSpeed:47,accel:24,price:3200,info:'Mais rápida que a antiga, transporta cargas.'},
        {model:'muscle',name:'MUSCLE V8',bodyStyle:'muscle',uploadedModel:null,maxSpeed:56,accel:32,price:4500,info:'Clássico Driver: torque forte, traseira solta.'},
        {model:'sport',name:'ESPORTIVO GT',bodyStyle:'muscle',uploadedModel:null,maxSpeed:63,accel:38,price:9000,info:'Velocidade máxima alta.'},
        {model:'limo',name:'LIMUSINE',bodyStyle:'limo',uploadedModel:null,maxSpeed:47,accel:19,price:12000,info:'Longa e lenta; motorista particular.'}
    ];
    static COLORS=[['Vermelho',0xd53934],['Azul',0x2563eb],['Preto',0x111827],
        ['Branco',0xe5e7eb],['Verde',0x15803d],['Amarelo',0xeab308]];
    static UPGRADE_PRICES=[600,1200,2400];
    /** CP07: registro único das atividades (driver-side-activities.js). */
    static get JOBS(){return DriverSideActivities.DEF;}
    static FILTERS={oficinas:'Oficinas',concessionarias:'Concessionárias',postos:'Postos',
        restaurantes:'Restaurantes/lojas',propriedades:'Propriedades',trabalhos:'Trabalhos',
        servicos:'Serviços e contratos',secretos:'Colecionáveis (pista a 70 m)'};

    /** Recompensa monetária da campanha (primeira conclusão apenas). */
    static missionReward(type){
        const t=String(type||'');
        if(/^story_(vegas|rio)_/.test(t))return 3000;
        if(t==='story_havana_lead'||t==='story_leaving'||t==='story_caine')return 2500;
        if(t.startsWith('story_'))return 1500;
        if(t==='freeroam')return 0;
        return 400;
    }
    // ------------------------------------------------------------------
    // CP11 — Desbloqueio gradual pela campanha. Fonte de progresso: união
    // de missões concluídas (jogo, save da casa, capítulos e recibos de
    // recompensa). Quem já possui/fez algo nunca perde o acesso.
    // ------------------------------------------------------------------
    static UNLOCK={
        jobs:{contrarrelogio:2,recuperacao:2,guincho:2,ambulancia:2,
            vip:5,perseguicao:5,fuga:5,corrida:5},
        dealer:{'pickup-new':2,muscle:2,sport:5,limo:5},
        properties:{'chi-restaurante':2,'chi-taxi':5,
            'hav-garagem-ampliada':'havana','hav-oficina':'havana',
            'veg-concessionaria':'vegas','veg-luxo':'vegas',
            'rio-casa-simples':'rio','rio-restaurante':'rio'}
    };
    progress(){
        const g=this.game,set=new Set(g.completedMissions||[]);
        for(const t of g.chapterProgress?.regionalCompleted||[])set.add(t);
        for(const c of this.economy.state.claims)
            if(c.startsWith('mission:'))set.add(c.slice(8));
        if(this._legacyCompleted===undefined){
            try{this._legacyCompleted=g.homeSave?.read?.()?.completed||[];}
            catch(_){this._legacyCompleted=[];}
        }
        for(const t of this._legacyCompleted||[])set.add(t);
        const story=[...set].filter(t=>String(t).startsWith('story_')).length;
        const cp=g.chapterProgress;
        return {story,
            havana:!!cp?.chicagoComplete||set.has('story_leaving')||set.has('story_havana_lead'),
            vegas:[...set].some(t=>/^story_vegas_/.test(t))||story>=9,
            rio:[...set].some(t=>/^story_rio_/.test(t))||story>=9};
    }
    static requirementText(req){
        if(typeof req==='number')return 'conclua '+req+' missões da campanha';
        return {havana:'chegue ao capítulo de Havana',vegas:'jogue uma missão em Las Vegas',
            rio:'jogue uma missão no Rio'}[req]||'avance na campanha';
    }
    lockReason(kind,id){
        const req=DriverOpenWorld.UNLOCK[kind]?.[id];
        if(req==null)return null;
        const e=this.economy.state;
        if(kind==='jobs'&&(e.stats['done_'+id]||0)>0)return null;
        if(kind==='properties'&&this.economy.owns(id))return null;
        if(kind==='dealer'&&e.vehicles.some(v=>v.model===id))return null;
        const p=this.progress();
        const ok=typeof req==='number'?p.story>=req:!!p[req];
        return ok?null:'🔒 Bloqueado: '+DriverOpenWorld.requirementText(req)+'.';
    }
    unlockedSet(){
        const out=new Set();
        for(const [kind,map] of Object.entries(DriverOpenWorld.UNLOCK))
            for(const id of Object.keys(map))if(!this.lockReason(kind,id))out.add(kind+':'+id);
        return out;
    }
    static unlockLabel(key){
        const [kind,id]=key.split(':');
        if(kind==='jobs')return DriverSideActivities.DEF[id]?.label||id;
        if(kind==='dealer')return DriverOpenWorld.DEALER.find(d=>d.model===id)?.name||id;
        return DriverOpenWorld.propertyCatalog()[id]?.name||id;
    }

    static jobPay(job,meters,timeLeft){
        return DriverSideActivities.pay(job,meters,timeLeft);
    }
    static jobTime(meters){return DriverSideActivities.travelTime(meters);}
    /** CP12: felony 0–100 → 0–5 estrelas. */
    static wantedStars(felony){
        const f=Number(felony);
        return Number.isFinite(f)&&f>0?Math.min(5,Math.ceil(f/20)):0;
    }
    static pathLength(path,from){
        let m=0,prev=from;
        for(const n of path||[]){m+=Math.hypot(n.x-prev.x,n.z-prev.z);prev=n;}
        return m;
    }

    constructor(game){
        this.game=game;
        let storage=null;
        try{storage=window.localStorage}catch(_){}
        this.economy=new DriverEconomy(storage);
        this.places=[];this.spots=[];
        this.cityKey=null;this.cityGroup=null;
        this.job=null;this.panel=null;this.panelPlace=null;
        this.nearPlace=null;this.lastFuelPos=null;
        this.filters=Object.fromEntries(Object.keys(DriverOpenWorld.FILTERS).map(k=>[k,true]));
        this.jobCounter=this.economy.state.stats.jobs||0;
        this.toastClock=0;
        this.syncGarageCapacity();
        if(typeof document!=='undefined'){
            this.buildHUD();
            this.economy.onChange(()=>this.refreshHUD());
            window.addEventListener('keydown',e=>this.onKey(e),true);
        }
    }

    // ------------------------------------------------------------------
    // Localização física validada
    // ------------------------------------------------------------------
    static spotOk(city,x,z){
        if(!Number.isFinite(x)||!Number.isFinite(z))return false;
        if(city.isWaterAt?.(x,z))return false;
        if(city.isPointBlocked?.(x,z,1.6,0.3))return false;
        if(city.interiorArea?.(x,z,4))return false;
        const y=city.getGroundHeightAt?.(x,z,null,false)??0;
        return Number.isFinite(y)&&y>-0.6&&y<2.5;
    }
    /**
     * Candidatos: lados das quadras com calçada (quando a cidade publica a
     * grade de calçadas) ou bordas da grade viária de 80 m. Cada ponto
     * exige o marcador livre e a faixa ao lado livre para o carro parar.
     */
    static candidates(city){
        const out=[];
        const cells=city.sidewalkGrid instanceof Set?[...city.sidewalkGrid]:
            city.sidewalkGrid instanceof Map?[...city.sidewalkGrid.keys()]:[];
        for(const key of cells){
            const [cx,cz]=String(key).split(':').map(Number);
            if(!Number.isFinite(cx)||!Number.isFinite(cz))continue;
            for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]])
                out.push({x:cx+dx*23,z:cz+dz*23,lx:cx+dx*32,lz:cz+dz*32,
                    bx:cx+dx*14,bz:cz+dz*14,heading:Math.atan2(dx,dz)});
        }
        if(!out.length){
            const ext=city.roadExtent||320;
            for(let gx=-ext;gx<=ext;gx+=80)for(let gz=-ext;gz<=ext;gz+=80)
                for(const [ox,oz] of [[10,24],[-10,-24],[24,-10],[-24,10]]){
                    const alongZ=Math.abs(ox)<Math.abs(oz);
                    out.push({x:gx+ox,z:gz+oz,
                        lx:alongZ?gx+Math.sign(ox)*4:gx+ox,
                        lz:alongZ?gz+oz:gz+Math.sign(oz)*4,
                        heading:alongZ?Math.sign(ox)*Math.PI/2:(oz>0?0:Math.PI)});
                }
        }
        return out;
    }
    static resolveSpots(city,origin,count,minGap=60){
        const o=origin||{x:0,z:0};
        const all=DriverOpenWorld.candidates(city).filter(c=>
            DriverOpenWorld.spotOk(city,c.x,c.z)&&
            DriverOpenWorld.spotOk(city,c.lx,c.lz))
            .map(c=>{
                // Fachada: um prédio logo atrás da calçada torna o ponto
                // coerente com comércio; praças/terrenos vazios vêm depois.
                const front=c.bx!=null&&!!city.isPointBlocked?.(c.bx,c.bz,2,.3);
                const d=Math.hypot(c.x-o.x,c.z-o.z);
                return {...c,d,front,score:d+(front?0:180)};
            })
            .filter(c=>c.d>25)
            .sort((a,b)=>a.score-b.score);
        const picked=[];
        for(const c of all){
            if(picked.length>=count)break;
            if(picked.every(p=>Math.hypot(p.x-c.x,p.z-c.z)>=minGap))picked.push(c);
        }
        return {picked,all};
    }

    /**
     * R94: escolhe locais com fachada real (parede atrás da calçada ou terreno
     * livre para um pequeno edifício). Mantém a regra de distância mínima.
     */
    static resolvePlaces(city,origin,wants,minGap=55){
        const {all}=DriverOpenWorld.resolveSpots(city,origin,wants.length*3,minGap);
        const B=typeof DriverPlaceBuildingsR94!=='undefined'?DriverPlaceBuildingsR94:null;
        const picked=[],used=[];
        const farEnough=c=>used.every(u=>Math.hypot(u.x-c.x,u.z-c.z)>=minGap);
        const nearDoor=plan=>(city.interiors||[]).some(i=>!i.r94&&i.door&&
            Math.hypot(i.door.x-plan.door.x,i.door.z-plan.door.z)<14);
        // Tipos com terreno próprio (posto, oficina, loja…) escolhem primeiro.
        const order=wants.map((t,i)=>i).sort((a,b)=>(B?.LOT?.[wants[b]]?1:0)-(B?.LOT?.[wants[a]]?1:0));
        const result=new Array(wants.length).fill(null);
        for(const i of order){
            for(const c of all){
                if(!farEnough(c))continue;
                let plan=null;
                if(B){try{plan=B.plan(city,c,wants[i])}catch(_){plan=null}
                    if(!plan||nearDoor(plan))continue;
                    if(B.LOT?.[wants[i]]&&!plan.lot)continue;     // 1ª passada: só terreno próprio
                }
                result[i]={spot:c,plan};used.push(c);break;
            }
        }
        // 2ª passada: quem não achou terreno próprio aceita fachada na parede.
        for(let i=0;i<wants.length;i++){
            if(result[i])continue;
            for(const c of all){
                if(!farEnough(c))continue;
                let plan=null;
                if(B){try{plan=B.plan(city,c,'__wall')}catch(_){plan=null}
                    if(!plan||nearDoor(plan))continue;}
                result[i]={spot:c,plan};used.push(c);break;
            }
        }
        for(const r of result)if(r)picked.push(r);
        return {picked:result,all};
    }
    rebuildCity(){
        const g=this.game,city=g.city;
        this.disposeMarkers();
        this.cancelJob('Cidade alterada: trabalho cancelado.');
        this.pendingJob=null;this.jailed=0;
        if(typeof DriverPlaceInteriorsR94!=='undefined')DriverPlaceInteriorsR94.unregisterAll(city);
        this.cityKey=g.currentCityKey;
        this.cityGroup=city.cityGroup||null;
        const props=DriverOpenWorld.PROPERTIES.filter(p=>p.city===this.cityKey);
        const wants=[...DriverOpenWorld.BUSINESS_ORDER,...props.map(d=>d.kind)];
        const need=wants.length;
        const origin=city.garageParking||city.safeHouseZone||{x:0,z:0};
        const {picked,all}=DriverOpenWorld.resolvePlaces(city,origin,wants,55);
        this.spots=all.filter((_,i)=>i%3===0).slice(0,220); // destinos de trabalho
        let i=0;
        for(const type of DriverOpenWorld.BUSINESS_ORDER){
            const s=picked[i++];if(!s)continue;
            this.places.push(this.makePlace({id:this.cityKey+'-'+type,kind:'business',
                type,name:DriverOpenWorld.BUSINESS[type].label},s.spot,s.plan));
        }
        for(const def of props){
            const s=picked[i++];if(!s)continue;
            this.places.push(this.makePlace({id:def.id,kind:'property',type:def.kind,
                name:def.name,def},s.spot,s.plan));
        }
        this.resolvedCount=this.places.length;
        this.expectedCount=need;
        // Interiores sob demanda + veículos da empresa estacionados em frente.
        let idx=0;
        for(const pl of this.places){
            if(typeof DriverPlaceInteriorsR94!=='undefined'&&
                typeof DriverPlaceBuildingsR94!=='undefined'&&
                DriverPlaceBuildingsR94.hasInterior(pl.type))
                DriverPlaceInteriorsR94.register(city,pl,idx++);
        }
        this.spawnCompanyVehicles();
        this.buildCollectibles(all);
        this.waypoint=null;this.route=null;
    }
    spawnCompanyVehicles(){
        const g=this.game;
        if(typeof DriverVehicle==='undefined'||!g.scene||!Array.isArray(g.vehicles))return;
        g.vehicles=g.vehicles.filter(v=>{
            if(!v._companyPlace)return true;
            v.root?.parent?.remove(v.root);return false;
        });
        for(const pl of this.places){
            if(pl.kind!=='business')continue;
            const def=DriverOpenWorld.COMPANY_VEHICLES[pl.type];if(!def)continue;
            const lane=pl.lane;
            if(!DriverOpenWorld.spotOk(g.city,lane.x,lane.z))continue;
            try{
                const v=new DriverVehicle(g.scene,{name:def.name,color:def.color,
                    bodyStyle:def.bodyStyle,x:lane.x,z:lane.z,
                    heading:(pl.heading||0)+Math.PI/2,maxSpeed:def.maxSpeed,accel:def.accel});
                v.isTaxi=!!def.isTaxi;v._companyPlace=pl.id;
                v.missionParked=true; // fica estacionado até o jogador levar
                g.vehicles.push(v);
            }catch(_){}
        }
        this.companyFleetRoot=g.vehicles[0];
        g.freeVehicleAssets?.decorateFleet?.();
    }
    // ------------------------------------------------------------------
    // CP07 #13 — Colecionáveis: 6 fitas escondidas por cidade, longe dos
    // estabelecimentos. Ordem determinística (mesma geometria = mesmos
    // locais) para que o id persistente aponte sempre para o mesmo ponto.
    // ------------------------------------------------------------------
    static COLLECTIBLES_PER_CITY=6;
    static COLLECTIBLE_REWARD=250;
    static COLLECTIBLE_BONUS=1000;
    static pickCollectibles(all,places,n=6){
        const far=[...all].sort((a,b)=>b.d-a.d||a.x-b.x||a.z-b.z);
        const out=[];
        for(const c of far){
            if(out.length>=n)break;
            if(places.some(p=>Math.hypot(p.x-c.x,p.z-c.z)<45))continue;
            if(out.some(o=>Math.hypot(o.x-c.x,o.z-c.z)<120))continue;
            out.push(c);
        }
        return out;
    }
    buildCollectibles(all){
        for(const c of this.collectibles||[])if(c.mesh)this.game.scene?.remove(c.mesh);
        const picks=DriverOpenWorld.pickCollectibles(all,this.places,
            DriverOpenWorld.COLLECTIBLES_PER_CITY);
        this.collectibles=picks.map((c,i)=>{
            const id='collect:'+this.cityKey+':'+i;
            const item={id,x:c.x,z:c.z,taken:this.economy.hasClaimed(id)};
            if(!item.taken&&typeof THREE!=='undefined'&&this.game.scene){
                const m=new THREE.Mesh(DriverOpenWorld.gemGeo||(DriverOpenWorld.gemGeo=
                    new THREE.OctahedronGeometry(.75,0)),
                    DriverOpenWorld.gemMat||(DriverOpenWorld.gemMat=
                        new THREE.MeshLambertMaterial({color:0xfbbf24,emissive:0x7c2d12})));
                const y=this.game.city.getGroundHeightAt?.(c.x,c.z,null,false)||0;
                m.position.set(c.x,y+1.3,c.z);m.name='driver-collectible-'+i;
                this.game.scene.add(m);item.mesh=m;
            }
            return item;
        });
    }
    updateCollectibles(dt){
        const pos=this.playerPos();
        for(const c of this.collectibles||[]){
            if(c.taken)continue;
            if(c.mesh)c.mesh.rotation.y+=dt*2;
            if(Math.hypot(c.x-pos.x,c.z-pos.z)>4.2)continue;
            const r=this.economy.claimReward(c.id,DriverOpenWorld.COLLECTIBLE_REWARD,'Colecionável');
            c.taken=true;
            if(c.mesh){this.game.scene?.remove(c.mesh);c.mesh=null;}
            if(!r.ok)continue;
            const st=this.economy.state.stats;st.collected=(st.collected||0)+1;
            const got=this.collectibles.filter(x=>x.taken).length;
            let msg='💎 Colecionável '+got+'/'+this.collectibles.length+': +'+
                DriverEconomy.format(DriverOpenWorld.COLLECTIBLE_REWARD);
            if(got===this.collectibles.length){
                const b=this.economy.claimReward('collect:'+this.cityKey+':all',
                    DriverOpenWorld.COLLECTIBLE_BONUS,'Coleção completa: '+this.cityKey);
                if(b.ok)msg+=' • COLEÇÃO COMPLETA +'+DriverEconomy.format(DriverOpenWorld.COLLECTIBLE_BONUS);
            }
            this.economy.persist();
            this.toast(msg);
        }
    }

    // ------------------------------------------------------------------
    // CP12 — Rota pelas ruas realmente dirigíveis (A* da grade viária,
    // DriverPursuitNavigation). Replaneja só quando o destino ou o nó da
    // grade do jogador muda. Sem rota válida: linha direta tracejada.
    // ------------------------------------------------------------------
    navTarget(){
        const t=this.jobTarget();
        if(t)return {...t,label:DriverSideActivities.stage(this.job)?.text||'Atividade'};
        return this.waypoint||null;
    }
    setWaypoint(place){
        this.waypoint=place?{x:place.lane?.x??place.x,z:place.lane?.z??place.z,
            label:place.name}:null;
        this.route=null;
        // Calcula já: com o mapa aberto o jogo está pausado.
        if(place){this.updateRoute();this.toast('📍 Destino marcado: '+place.name);}
    }
    updateRoute(){
        const t=this.navTarget();
        if(!t){this.route=null;return;}
        const pos=this.playerPos();
        if(this.waypoint&&!this.job&&Math.hypot(t.x-pos.x,t.z-pos.z)<15){
            this.toast('📍 Você chegou: '+this.waypoint.label);
            this.waypoint=null;this.route=null;return;
        }
        if(typeof DriverPursuitNavigation==='undefined')return;
        const step=DriverPursuitNavigation.STEP;
        const node=Math.round(pos.x/step)+':'+Math.round(pos.z/step);
        const key=Math.round(t.x)+':'+Math.round(t.z)+'|'+node;
        if(this.route&&this.route.key===key)return;
        let path=null;
        try{path=DriverPursuitNavigation.plan(this.game.city,pos,{x:t.x,z:t.z});}catch(_){}
        this.route={key,path,direct:!path};
    }
    makePlace(info,spot,plan){
        const city=this.game.city;
        const y=city.getGroundHeightAt?.(spot.x,spot.z,null,false)||0;
        const place={...info,x:spot.x,z:spot.z,y,lane:{x:spot.lx,z:spot.lz},
            heading:spot.heading};
        if(plan){place.plan=plan;place.door={...plan.door};place.out={...plan.out};}
        else{place.door={x:spot.x,z:spot.z};place.out={x:spot.x,z:spot.z};}
        if(typeof THREE!=='undefined'&&this.game.scene)
            place.marker=this.buildMarker(place);
        return place;
    }
    buildMarker(place){
        // R94: fachada real colada na parede (sem poste nem placa flutuante).
        const isProp=place.kind==='property';
        const owned=isProp&&this.economy.owns(place.id);
        const color=isProp?(owned?0x34d399:0xe2e8f0):DriverOpenWorld.BUSINESS[place.type].color;
        const group=new THREE.Group();
        group.name='driver-open-world-'+place.id;
        const B=typeof DriverPlaceBuildingsR94!=='undefined'?DriverPlaceBuildingsR94:null;
        if(B&&place.plan){
            const built=B.build(this.game.city,place,place.plan,{});
            if(built.collider&&!place.collider){
                place.collider=built.collider;
                this.game.city.buildingBoxes.push(built.collider);
                if(this.game.city._spatialCollisions)this.game.city._spatialCollisions.boxes=null;
            }
            if(isProp){
                // Plaqueta pequena ao lado da porta (não mostra preço).
                const L=built.group.children[0];
                const tex=B.signTexture(owned?'SUA':'À VENDA',owned?'#065f46':'#f8fafc',
                    owned?'#d1fae5':'#991b1b');
                const plq=new THREE.Mesh(new THREE.PlaneGeometry(.95,.34),
                    new THREE.MeshBasicMaterial({map:tex}));
                plq.position.set(1.9,1.7,.2);L.add(plq);
            }
            group.add(built.group);group.userData.facade=built.group;
        }
        const ring=new THREE.Mesh(DriverOpenWorld.ringGeo||(DriverOpenWorld.ringGeo=
            new THREE.RingGeometry(.9,1.25,24)),
            new THREE.MeshBasicMaterial({color,transparent:true,opacity:.7,
                side:THREE.DoubleSide,depthWrite:false}));
        ring.rotation.x=-Math.PI/2;ring.position.set(place.out.x-place.x,.08,place.out.z-place.z);
        group.add(ring);group.userData.ring=ring;
        group.position.set(place.x,place.y,place.z);
        // A fachada usa coordenadas de mundo: compensar a posição do grupo.
        if(group.userData.facade){
            group.userData.facade.position.x-=place.x;
            group.userData.facade.position.z-=place.z;
            group.userData.facade.position.y-=place.y;
        }
        group.userData.cc0SharedAsset=false;
        this.game.scene.add(group);
        return group;
    }
    disposeMarkers(){
        for(const p of this.places){
            if(p.collider&&Array.isArray(this.game.city?.buildingBoxes)){
                this.game.city.buildingBoxes=this.game.city.buildingBoxes.filter(b=>b!==p.collider);
                if(this.game.city._spatialCollisions)this.game.city._spatialCollisions.boxes=null;
            }
            if(!p.marker)continue;
            this.game.scene?.remove(p.marker);
            p.marker.traverse(o=>{
                if(o.userData?.r94Merged)o.geometry?.dispose?.();   // geometria própria do local
            });
        }
        this.places=[];
        if(this.job?.marker){this.game.scene?.remove(this.job.marker);}
    }
    refreshMarker(place){
        if(!place?.marker)return;
        this.game.scene.remove(place.marker);
        place.marker.traverse(o=>{if(o.userData?.r94Merged)o.geometry?.dispose?.();});
        place.marker=this.buildMarker(place);
    }

    // ------------------------------------------------------------------
    // Ciclo por quadro
    // ------------------------------------------------------------------
    playerPos(){
        const g=this.game;
        if(g.mode==='driving'&&g.playerCar)return {x:g.playerCar.x,z:g.playerCar.z};
        const t=g.tanner?.group?.position;
        return t?{x:t.x,z:t.z}:{x:0,z:0};
    }
    ensureCompanyFleet(){
        const g=this.game;
        if(!g.city?.ready||!g.vehicles?.length)return;
        // startMission recria o primeiro carro mesmo quando a cidade permanece.
        if(this.cityKey!==g.currentCityKey||
            (g.city.cityGroup&&this.cityGroup!==g.city.cityGroup))this.rebuildCity();
        else if(this.companyFleetRoot!==g.vehicles[0])this.spawnCompanyVehicles();
        this.companyFleetRoot=g.vehicles[0];
    }
    update(dt){
        const g=this.game;
        if(!g.city?.ready)return;
        this.ensureCompanyFleet();
        this.economy.tickIncome(dt,DriverOpenWorld.propertyCatalog());
        this.updateFuel();
        this.updateJob(dt);
        this.updateCollectibles(dt);
        this.updateRoute();
        // Proximidade de estabelecimentos
        const pos=this.playerPos();
        const driving=g.mode==='driving';
        const slow=!driving||Math.abs(g.playerCar?.speed||0)<4;
        let near=null,best=1e9,door=null,doorBest=1e9;
        const inside=g.interiorPlace?.r94?g.interiorPlace:null;
        if(inside){
            // Dentro do local: o atendimento só vale perto do balcão.
            const pl=this.places.find(p=>p.id===inside.placeId);
            if(pl&&typeof DriverPlaceInteriorsR94!=='undefined'&&
                DriverPlaceInteriorsR94.nearCounter(inside,pos))near=pl;
        }else if(!g.interiorPlace)for(const p of this.places){
            const hasRoom=typeof DriverPlaceBuildingsR94!=='undefined'&&
                DriverPlaceBuildingsR94.hasInterior(p.type);
            const d=Math.hypot(p.x-pos.x,p.z-pos.z);
            const lane=Math.hypot(p.lane.x-pos.x,p.lane.z-pos.z);
            const r=Math.min(d,driving?lane:d);
            if(hasRoom){
                // Locais com porta: aproxime-se a pé e use E para entrar.
                if(d<(driving?12:5.5)&&d<doorBest){doorBest=d;door=p;}
            }else if(r<(driving?9:5.5)&&r<best){best=r;near=p;}
        }
        this.nearPlace=slow?near:null;
        this.doorPlace=slow?door:null;
        this.refreshPrompt();
        if(this.toastClock>0){
            this.toastClock-=dt;
            if(this.toastClock<=0)this.el.toast?.classList.add('hidden');
        }
        for(const p of this.places)if(p.marker){
            const ring=p.marker.userData?.ring;
            if(ring)ring.rotation.z+=dt*.8;
        }
        if(this._hudClock===undefined||(this._hudClock-=dt)<=0){
            this._hudClock=.25;this.refreshHUD();
        }
    }
    restoreNpcPhysics(car){
        if(!car||car._cp05Base==null)return;
        car.maxSpeed=car._cp05Base.maxSpeed;car.accel=car._cp05Base.accel;
        delete car.brakeMultiplier;delete car.gripMultiplier;
        car._cp05Sig=null;car._cp05Base=null;
    }
    updateFuel(){
        const g=this.game,car=g.playerCar;
        // Carro deixado para trás volta a ser NPC com a física original.
        if(this._tunedCar&&(this._tunedCar!==car||g.mode!=='driving')){
            this.restoreNpcPhysics(this._tunedCar);this._tunedCar=null;
        }
        if(g.mode!=='driving'||!car){this.lastFuelPos=null;return;}
        this._tunedCar=car;
        const p={x:car.x,z:car.z,car};
        // Missões principais não consomem combustível: nunca quebrar a campanha.
        if(this.lastFuelPos&&this.lastFuelPos.car===car&&!g.missionActive)
            this.economy.burnFuel(Math.hypot(p.x-this.lastFuelPos.x,p.z-this.lastFuelPos.z));
        this.lastFuelPos=p;
        this.applyUpgrades(car);
        // Tanque vazio: modo de emergência lento, nunca imobiliza.
        if(this.economy.state.settings.fuelEnabled&&this.economy.state.fuel<=0&&
            !g.missionActive)
            car.speed=Math.max(-6,Math.min(car.speed,9));
    }
    /**
     * CP08: perfil de dirigibilidade por carroceria (só no carro que o
     * jogador dirige; NPCs e missões mantêm a física original).
     * brake = força de frenagem, grip = estabilização lateral.
     */
    static HANDLING={
        muscle:{brake:1,grip:1,label:'Muscle: traseira solta, freio médio'},
        truck:{brake:.82,grip:.84,label:'Utilitário: pesado, freia longe, desliza'},
        bus:{brake:.72,grip:.78,label:'Ônibus: muito pesado'},
        limo:{brake:.86,grip:.9,label:'Limusine: longa e lenta nas curvas'},
        motorcycle:{brake:1.12,grip:1.18,label:'Moto: ágil e precisa'},
        police:{brake:1.1,grip:1.06,label:'Viatura: freios e suspensão reforçados'}
    };
    static handlingFor(car){
        if(car?.isPolice)return this.HANDLING.police;
        return this.HANDLING[car?.bodyStyle]||this.HANDLING.muscle;
    }
    applyUpgrades(car){
        if(!car||car.isPolice&&car!==this.game.playerCar)return;
        const u=this.economy.state.upgrades;
        const sig=[u.engine||0,u.brakes||0,u.suspension||0,car.bodyStyle,!!car.isPolice].join(',');
        if(car._cp05Sig===sig)return;
        if(car._cp05Base==null)car._cp05Base={maxSpeed:car.maxSpeed,accel:car.accel};
        car.maxSpeed=car._cp05Base.maxSpeed*(1+.05*(u.engine||0));
        car.accel=car._cp05Base.accel*(1+.08*(u.engine||0));
        const hp=DriverOpenWorld.handlingFor(car);
        car.brakeMultiplier=hp.brake*(1+.12*(u.brakes||0));
        car.gripMultiplier=hp.grip*(1+.1*(u.suspension||0));
        car._cp05Sig=sig;
    }
    static propertyCatalog(){
        if(!this._catalog)this._catalog=Object.fromEntries(
            this.PROPERTIES.map(p=>[p.id,p]));
        return this._catalog;
    }
    garageCapacity(){
        let slots=DriverTannerGarage?.MAX_CARS||5;
        for(const p of DriverOpenWorld.PROPERTIES)
            if(this.economy.owns(p.id))slots+=p.garageSlots||0;
        return slots;
    }
    syncGarageCapacity(){
        this.game.tannerGarage?.setCapacity?.(this.garageCapacity());
    }

    // ------------------------------------------------------------------
    // Integração com a campanha
    // ------------------------------------------------------------------
    onMainMissionStart(type){
        if(type&&type!=='freeroam')this.cancelJob('Missão principal iniciada: trabalho cancelado.');
    }
    onMissionComplete(type){
        const value=DriverOpenWorld.missionReward(type);
        if(!value)return null;
        const before=this._unlockSnapshot||this.unlockedSet();
        const r=this.economy.claimReward('mission:'+type,value,'Missão: '+type);
        const after=this.unlockedSet();this._unlockSnapshot=after;
        const fresh=[...after].filter(k=>!before.has(k)).map(DriverOpenWorld.unlockLabel);
        if(r.ok)this.toast('+'+DriverEconomy.format(value)+' • recompensa de missão'+
            (fresh.length?' • DESBLOQUEADO: '+fresh.slice(0,4).join(', ')+(fresh.length>4?'…':''):''));
        return r;
    }

    // ------------------------------------------------------------------
    // Trabalhos secundários (CP07)
    // ------------------------------------------------------------------
    jobRequirement(job){return DriverSideActivities.requirement(this.game,job);}
    pickSpot(from,min,max,exclude){
        const pool=this.spots.filter(s=>{
            const d=Math.hypot(s.lx-from.x,s.lz-from.z);
            return d>=min&&d<=max&&s!==exclude;
        });
        if(!pool.length)return null;
        return pool[Math.floor(Math.random()*pool.length)];
    }
    startJob(type){
        const g=this.game;
        if(this.job)return {ok:false,error:'Já existe uma atividade em andamento.'};
        if(g.missionActive||g.missionType!=='freeroam')
            return {ok:false,error:'Disponível somente no passeio livre.'};
        const lock=this.lockReason('jobs',type);
        if(lock)return {ok:false,error:lock};
        const req=this.jobRequirement(type);
        if(req)return {ok:false,error:req};
        const built=DriverSideActivities.build(this,type);
        if(!built.ok)return built;
        const job=built.job;
        this.jobCounter++;
        this.economy.state.stats.jobs=this.jobCounter;this.economy.persist();
        job.id='job:'+type+':'+this.cityKey+':'+this.jobCounter+':'+Date.now().toString(36);
        job.stage=DriverSideActivities.stage(job).id;
        this.job=job;
        this.placeJobMarker();
        const D=DriverSideActivities.DEF[type];
        this.toast(D.icon+' '+D.label+': '+DriverSideActivities.stage(job).text+'.');
        return {ok:true};
    }
    jobTarget(){return this.job?DriverSideActivities.target(this.job):null;}
    placeJobMarker(){
        if(this.job?.marker)this.game.scene?.remove(this.job.marker);
        const st=DriverSideActivities.stage(this.job);
        if(!st||!st.target||typeof THREE==='undefined'||!this.game.scene)return;
        const t=st.target;
        const m=new THREE.Mesh(DriverOpenWorld.jobGeo||(DriverOpenWorld.jobGeo=
            new THREE.CylinderGeometry(3.2,3.2,7,20,1,true)),
            DriverOpenWorld.jobMat||(DriverOpenWorld.jobMat=new THREE.MeshBasicMaterial({
                color:0xfacc15,transparent:true,opacity:.32,side:THREE.DoubleSide,
                depthWrite:false})));
        const y=this.game.city.getGroundHeightAt?.(t.x,t.z,null,true)||0;
        m.position.set(t.x,y+3.5,t.z);m.name='driver-job-target';
        this.game.scene.add(m);this.job.marker=m;
    }
    cancelJob(reason){
        if(!this.job)return;
        if(this.job.marker)this.game.scene?.remove(this.job.marker);
        DriverSideActivities.release(this.job);
        this.job=null;this.route=null;
        if(reason)this.toast(reason);
    }
    updateJob(dt){
        const j=this.job,g=this.game;
        if(!j)return;
        if(g.missionActive){this.cancelJob('Missão principal iniciada: atividade cancelada.');return;}
        const r=DriverSideActivities.update(this,j,dt);
        DriverSideActivities.updateTow(g,j);
        if(r.event==='fail'){this.cancelJob(r.text);return;}
        if(r.event==='stage'){
            j.stage=DriverSideActivities.stage(j).id;
            this.placeJobMarker();this.route=null;
            this.toast(r.text);return;
        }
        if(r.event!=='done')return;
        if(j.jailed){
            this.jailed=(this.jailed||0)+1;
            if(typeof DriverPlaceInteriorsR94!=='undefined')DriverPlaceInteriorsR94.syncPrisoners(this);
            this.toast('🚔 Suspeito preso! Veja a cela na delegacia.');
        }
        // Conclusão: dano reduz o pagamento, como uma corrida de verdade.
        const dmg=Math.max(0,(j.car?.damage||0)-j.startDamage);
        const quality=Math.min(j.quality??1,1-Math.min(.6,dmg/100));
        const pay=Math.max(20,DriverSideActivities.pay(j.type,j.meters,
            j.type==='contrarrelogio'?j.timeLeft:Math.min(j.timeLeft,30),quality));
        const res=this.economy.claimReward(j.id,pay,DriverSideActivities.DEF[j.type].label);
        if(j.marker)g.scene?.remove(j.marker);
        DriverSideActivities.release(j);
        this.job=null;this.route=null;
        if(res.ok){
            const st=this.economy.state.stats;
            st.jobsDone=(st.jobsDone||0)+1;
            st['done_'+j.type]=(st['done_'+j.type]||0)+1;
            this.economy.persist();
            this.toast('✔ '+DriverSideActivities.DEF[j.type].label+' concluído: +'+
                DriverEconomy.format(pay)+' (K para outra)');
        }
    }

    // ------------------------------------------------------------------
    // Serviços (CP05)
    // ------------------------------------------------------------------
    discount(){
        // Dono da oficina de Havana paga metade nos reparos/melhorias.
        return this.economy.owns('hav-oficina')?.5:1;
    }
    repairCost(car){
        return Math.max(25,Math.round((car?.damage||0)*6*this.discount()));
    }
    /** Carro atendido: o que você dirige ou o seu carro estacionado a até 30 m do local. */
    serviceCar(){
        const g=this.game;
        if(g.mode==='driving')return g.playerCar||null;
        const car=g.playerCar,p=this.nearPlace||this.panelPlace;
        if(!car||!p||!g.interiorPlace?.r94)return null;
        return Math.hypot(car.x-p.lane.x,car.z-p.lane.z)<=30?car:null;
    }
    service(action,arg){
        const g=this.game,car=this.serviceCar();
        const e=this.economy;
        const needCar=()=>car?null:{ok:false,error:'Traga um veículo até a vaga.'};
        let r;
        switch(action){
        case 'repair':{
            if(needCar())return needCar();
            if((car.damage||0)<1)return {ok:false,error:'O veículo não tem danos.'};
            r=e.debit(this.repairCost(car),'Reparo de motor e carroceria','service');
            if(r.ok){car.damage=0;car.damageZones={front:0,rear:0,left:0,right:0};
                car.breakawayFlags={front:false,rear:false,left:false,right:false};
                car.engineSmokeClock=0;}
            break;}
        case 'tires':{
            if(needCar())return needCar();
            const missing=Math.max(0,4-(car.hubcaps??4));
            if(car.bodyStyle==='motorcycle'||!missing)
                return {ok:false,error:'Pneus e calotas já estão em ordem.'};
            r=e.debit(Math.round(40*missing*this.discount()),'Pneus e calotas','service');
            if(r.ok){car.hubcaps=4;for(const m of car.hubcapMeshes||[])m.visible=true;}
            break;}
        case 'paint':{
            if(needCar())return needCar();
            const hex=Number(arg);
            r=e.debit(Math.round(150*this.discount()),'Pintura','service');
            if(r.ok){car.color=hex;car.setPaintColor?.(hex);
                if(car._lodProxy){car.root.remove(car._lodProxy);car._lodProxy=null;}}
            break;}
        case 'upgrade':{
            const k=String(arg);
            if(!['engine','brakes','suspension'].includes(k))return {ok:false,error:'Inválido'};
            const lvl=e.state.upgrades[k]||0;
            if(lvl>=3)return {ok:false,error:'Nível máximo.'};
            r=e.debit(Math.round(DriverOpenWorld.UPGRADE_PRICES[lvl]*this.discount()),
                'Melhoria: '+k+' nível '+(lvl+1),'upgrade');
            if(r.ok){e.state.upgrades[k]=lvl+1;e.persist();if(car)car._cp05Sig=null;}
            break;}
        case 'refuel':r=e.refuel(3);break;
        case 'wash':{
            if(needCar())return needCar();
            r=e.debit(15,'Lavagem e calibragem','service');
            if(r.ok)car.damage=Math.max(0,(car.damage||0)-3);
            break;}
        case 'fuelToggle':e.setFuelEnabled(!e.state.settings.fuelEnabled);
            r={ok:true};break;
        case 'food':{
            const items={lanche:[12,'Lanche'],refeicao:[28,'Refeição completa'],cafe:[6,'Café']};
            const it=items[arg];if(!it)return {ok:false,error:'Inválido'};
            r=e.debit(it[0],it[1],'food');
            // Sem barra de vida a pé: a comida restaura o fôlego de corrida.
            if(r.ok&&g.tanner)g.tanner.foodBoost=it[0]>=28?120:60;
            break;}
        case 'buyCar':{
            const m=DriverOpenWorld.DEALER.find(d=>d.model===arg?.model);
            if(!m)return {ok:false,error:'Modelo inválido'};
            const lockCar=this.lockReason('dealer',m.model);
            if(lockCar){this.flash(lockCar);return {ok:false,error:lockCar};}
            const garage=g.tannerGarage;
            this.syncGarageCapacity();
            if(!garage||garage.cars.length>=garage.capacity)
                return {ok:false,error:'Garagem cheia: compre uma propriedade com vagas.'};
            const color=Number(arg.color)||0xd53934;
            r=e.debit(m.price,'Compra: '+m.name,'vehicle');
            if(r.ok){
                const tag=Math.random().toString(36).slice(2,5).toUpperCase();
                const name=(m.name+' #'+tag).slice(0,40);
                garage.cars.push(DriverTannerGarage.sanitize({name,color,
                    bodyStyle:m.bodyStyle,uploadedModel:m.uploadedModel,
                    maxSpeed:m.maxSpeed,accel:m.accel,damage:0}));
                garage.persist();
                e.addVehicle({model:m.model,color,price:m.price,name});
                e.state.stats.purchases++;e.persist();
                this.toast('🚗 '+name+' enviado para a garagem de Tanner (tecla U/garagem).');
            }
            break;}
        case 'sellCar':{
            const v=e.state.vehicles.find(x=>x.id===arg);
            if(!v)return {ok:false,error:'Veículo não encontrado.'};
            const garage=g.tannerGarage;
            const idx=garage?.cars.findIndex(c=>c.name===v.name)??-1;
            if(idx<0)return {ok:false,error:'Guarde o veículo na garagem antes de vender.'};
            garage.cars.splice(idx,1);garage.persist();
            e.state.vehicles=e.state.vehicles.filter(x=>x!==v);
            r=e.credit(Math.round(v.price*.6),'Venda: '+(v.name||v.model),'sale');
            break;}
        case 'buyProperty':{
            const def=DriverOpenWorld.propertyCatalog()[arg];
            const lockP=def&&this.lockReason('properties',def.id);
            if(lockP){this.flash(lockP);return {ok:false,error:lockP};}
            r=e.buyProperty(def);
            if(r.ok){this.syncGarageCapacity();
                this.refreshMarker(this.places.find(p=>p.id===def.id));
                this.toast('🏠 '+def.name+' adquirida!');}
            break;}
        case 'sellProperty':{
            const def=DriverOpenWorld.propertyCatalog()[arg];
            const garage=g.tannerGarage;
            const after=this.garageCapacity()-(def?.garageSlots||0);
            if(garage&&garage.cars.length>after)
                return {ok:false,error:'Retire carros da garagem antes de vender.'};
            r=e.sellProperty(def);
            if(r.ok){this.syncGarageCapacity();
                this.refreshMarker(this.places.find(p=>p.id===def.id));}
            break;}
        case 'collect':r=e.collectIncome(DriverOpenWorld.propertyCatalog()[arg]);break;
        case 'job':r=this.startJob(arg);if(r.ok)this.closePanel();break;
        case 'waypoint':{
            const pl=arg===''||arg==null?null:this.places[Number(arg)];
            this.setWaypoint(pl||null);r={ok:true};
            if(pl)this.closePanel();
            break;}
        default:return {ok:false,error:'Ação desconhecida'};
        }
        if(r&&!r.ok&&r.error)this.flash(r.error);
        else if(r?.tx)this.flash((r.tx.amount>0?'+':'')+DriverEconomy.format(r.tx.amount)+' • '+r.tx.reason);
        if(this.panel)this.renderPanel();
        return r;
    }
    nearOwnedSavePoint(){
        const p=this.nearPlace;
        return !!(p&&p.kind==='property'&&p.def?.save&&this.economy.owns(p.id)&&
            this.game.mode==='on_foot');
    }

    // ------------------------------------------------------------------
    // HUD, painel e radar
    // ------------------------------------------------------------------
    buildHUD(){
        const css=document.createElement('style');
        css.textContent=`
#ow-hud{margin:-2px 0 2px;padding:6px 8px;border:1px solid #a16207;border-radius:6px;
 background:linear-gradient(180deg,#1c1917ee,#0c0a09ee);box-shadow:inset 0 0 0 1px #00000080}
#ow-money{font:700 17px/1.1 'Chakra Petch',Consolas,monospace;color:#4ade80;letter-spacing:1px;
 display:flex;justify-content:space-between;align-items:center;gap:6px;text-shadow:0 0 6px #16a34a80}
#ow-money.ow-up{animation:owUp .6s ease-out}#ow-money.ow-down{animation:owDown .6s ease-out}
@keyframes owUp{0%{color:#bbf7d0;transform:scale(1.08)}100%{color:#4ade80;transform:none}}
@keyframes owDown{0%{color:#fca5a5;transform:scale(1.05)}100%{color:#4ade80;transform:none}}
#ow-wanted.ow-hot{animation:owPulse 1s infinite}
@keyframes owPulse{50%{color:#60a5fa;text-shadow:0 0 8px #3b82f6}}
#ow-fuel{height:5px;margin-top:4px;background:#1e293b;border-radius:3px;overflow:hidden}
#ow-fuel>i{display:block;height:100%;background:linear-gradient(90deg,#ef4444,#facc15,#22c55e)}
#ow-prompt{position:fixed;left:50%;bottom:205px;transform:translateX(-50%);z-index:40;
 background:#0f172aee;border:1px solid #facc15;color:#fde68a;padding:8px 14px;border-radius:8px;
 font:700 13px sans-serif;pointer-events:auto;cursor:pointer}
#ow-toast{position:fixed;left:50%;top:84px;transform:translateX(-50%);z-index:45;
 background:linear-gradient(180deg,#052e16f2,#022c22f2);border:1px solid #4ade80;color:#dcfce7;
 padding:9px 16px;border-radius:8px;font:700 14px 'Chakra Petch',sans-serif;letter-spacing:.5px;
 max-width:92vw;text-align:center;pointer-events:none;box-shadow:0 6px 20px #0008;
 animation:owIn .35s ease-out}
@keyframes owIn{from{opacity:0;transform:translate(-50%,-12px)}to{opacity:1;transform:translate(-50%,0)}}
#ow-job{position:fixed;right:12px;top:200px;z-index:40;background:#0f172aee;color:#fde68a;
 border:1px solid #facc15;border-left:4px solid #facc15;border-radius:6px;padding:7px 11px;
 font:700 13px 'Chakra Petch',Consolas,monospace;max-width:min(360px,70vw);box-shadow:0 4px 14px #0007}
#ow-panel{position:fixed;inset:0;z-index:60;background:#020617cc;display:flex;
 align-items:center;justify-content:center;font-family:Inter,sans-serif}
#ow-panel .box{width:min(640px,94vw);max-height:88vh;overflow:auto;background:#0f172a;
 border:2px solid #facc15;border-radius:10px;color:#e2e8f0;padding:16px}
#ow-panel h3{margin:0 0 4px;color:#facc15;font:800 18px sans-serif}
#ow-panel .row{display:flex;justify-content:space-between;align-items:center;gap:8px;
 padding:7px 0;border-bottom:1px solid #1e293b;font-size:13px}
#ow-panel button{background:#facc15;color:#0f172a;border:0;border-radius:6px;padding:6px 10px;
 font:800 12px sans-serif;cursor:pointer;white-space:nowrap}
#ow-panel button.alt{background:#334155;color:#e2e8f0}
#ow-panel button:disabled{opacity:.4;cursor:not-allowed}
#ow-panel small{color:#94a3b8}
#ow-panel .msg{min-height:18px;color:#fda4af;font-weight:700;font-size:12px;margin:6px 0}
#ow-panel .tabs{display:flex;gap:6px;flex-wrap:wrap;margin:8px 0}
#ow-mobile{position:fixed;right:12px;bottom:300px;z-index:40;width:48px;height:48px;border-radius:50%;
 background:#facc15;color:#0f172a;font-size:22px;border:2px solid #0f172a;display:none}
@media (pointer:coarse){#ow-mobile{display:block}}
.ow-hidden{display:none!important}`;
        document.head.appendChild(css);
        const panel=document.getElementById('hud-player-panel');
        const box=document.createElement('div');
        box.id='ow-hud';
        box.innerHTML='<div id="ow-money"><span id="ow-balance">$500</span>'+
            '<span><span id="ow-wanted" title="Nível de procurado" style="color:#f87171;font-size:13px;letter-spacing:1px"></span>'+
            '<b id="ow-wanted-state" style="font:800 9px sans-serif;color:#93c5fd;margin-left:3px"></b></span>'+
            '<small id="ow-fuel-label" style="color:#94a3b8;font:700 10px sans-serif">⛽ 100%</small></div>'+
            '<div id="ow-fuel"><i id="ow-fuel-bar" style="width:100%"></i></div>';
        if(panel)panel.insertBefore(box,panel.firstChild);
        else{box.style.cssText='position:fixed;left:10px;top:10px;z-index:30;width:180px';
            document.body.appendChild(box);}
        const mk=(id,cls='')=>{const d=document.createElement('div');d.id=id;
            d.className=cls;document.body.appendChild(d);return d;};
        this.el={balance:document.getElementById('ow-balance'),
            fuelBar:document.getElementById('ow-fuel-bar'),
            fuelLabel:document.getElementById('ow-fuel-label'),
            wanted:document.getElementById('ow-wanted'),
            prompt:mk('ow-prompt','ow-hidden'),toast:mk('ow-toast','hidden ow-hidden'),
            jobBox:mk('ow-job','ow-hidden')};
        this.el.prompt.addEventListener('click',()=>this.openPanel(this.nearPlace));
        const mob=document.createElement('button');mob.id='ow-mobile';mob.type='button';
        mob.textContent='🏪';mob.title='Estabelecimento / trabalhos (K)';
        mob.addEventListener('click',()=>this.openPanel(this.nearPlace));
        document.body.appendChild(mob);
        this.refreshHUD();
    }
    hudVisible(){
        const hud=document.getElementById('hud-layer');
        return !hud||!hud.classList.contains('hidden');
    }
    refreshHUD(){
        if(!this.el)return;
        const e=this.economy.state;
        const txt=DriverEconomy.format(e.balance);
        if(this.el.balance.textContent!==txt){
            const money=this.el.balance.parentElement;
            if(this._lastBal!=null&&money){
                money.classList.remove('ow-up','ow-down');void money.offsetWidth;
                money.classList.add(e.balance>this._lastBal?'ow-up':'ow-down');
            }
            this._lastBal=e.balance;
            this.el.balance.textContent=txt;
        }
        const mapBtn=document.getElementById('d2-map-btn');
        if(mapBtn)mapBtn.style.display=this.hudVisible()?'':'none';
        const mob=document.getElementById('ow-mobile');
        if(mob)mob.style.visibility=this.hudVisible()?'':'hidden';
        const fuel=Math.round(e.fuel);
        this.el.fuelBar.style.width=(e.settings.fuelEnabled?fuel:100)+'%';
        this.el.fuelLabel.textContent=e.settings.fuelEnabled?'⛽ '+fuel+'%':'⛽ clássico';
        const stars=DriverOpenWorld.wantedStars(this.game.felony);
        const st='★'.repeat(stars)+'☆'.repeat(5-stars);
        if(this.el.wanted.textContent!==st)this.el.wanted.textContent=st;
        this.el.wanted.style.opacity=stars?'1':'.35';
        this.el.wanted.classList.toggle('ow-hot',stars>=2);
        // CP09: situação da perseguição informada pelo rádio policial.
        const radio=this.game.policeRadio?.status;
        const label=stars?(radio==='seen'?' AVISTADO':' BUSCA'):'';
        this.el.wanted.title='Nível de procurado'+label;
        const wl=document.getElementById('ow-wanted-state');
        if(wl&&wl.textContent!==label)wl.textContent=label;
        const j=this.job,t=this.navTarget();
        this.el.jobBox.classList.toggle('ow-hidden',!t||!this.hudVisible());
        if(t){
            const p=this.playerPos(),m=this.routeMeters(p,t);
            let txt;
            if(j){
                const D=DriverSideActivities.DEF[j.type],stg=DriverSideActivities.stage(j);
                txt=D.icon+' '+(stg?.text||'')+' • '+m+' m • '+Math.max(0,Math.ceil(j.timeLeft))+' s';
                if(stg?.kind==='drift')txt=D.icon+' Drift: '+Math.round(j.score||0)+'/'+stg.need+' • '+Math.max(0,Math.ceil(j.timeLeft))+' s';
                if(stg?.kind==='escape')txt=D.icon+' Despiste a polícia • '+stars+'★ • '+Math.max(0,Math.ceil(j.timeLeft))+' s';
                const race=DriverSideActivities.raceStanding(j,p);
                if(race)txt=D.icon+' '+race.position+'º LUGAR • '+(stg?.text||'')+' • '+m+' m • '+
                    (race.out?'rival abandonou':'rival a '+race.rival+' m da chegada');
                if(stg?.kind==='ram')txt=D.icon+' Suspeito a '+m+' m • dano '+Math.round(stg.car.damage||0)+'/'+stg.need+' • '+Math.max(0,Math.ceil(j.timeLeft))+' s';
            }else txt='📍 '+t.label+' • '+m+' m';
            if(this.el.jobBox.textContent!==txt)this.el.jobBox.textContent=txt;
        }
    }
    refreshPrompt(){
        if(!this.el)return;
        const g=this.game,p=this.nearPlace,d=this.doorPlace;
        let t='';
        if(!this.panel&&this.hudVisible()){
            const inside=g.interiorPlace?.r94?g.interiorPlace:null;
            if(p&&inside)t='[E] '+inside.counter.label+' • '+p.name;
            else if(p)t='[K] '+DriverOpenWorld.BUSINESS[p.type]?.icon+' '+p.name;
            else if(d){
                const price=d.kind==='property'&&!this.economy.owns(d.id)?' • À VENDA $'+d.def.price:'';
                t=g.mode==='driving'?'Estacione e desça (E) para entrar: '+d.name:
                    '[E] Entrar: '+d.name+price;
            }else if(g.mode==='driving'&&!this.job&&g.missionType==='freeroam'){
                const list=DriverOpenWorld.vehicleJobs(g.playerCar);
                if(list.length)t='[X] Trabalho: '+list.map(k=>DriverOpenWorld.JOBS[k].label).join(' / ');
            }
        }
        this.el.prompt.classList.toggle('ow-hidden',!t);
        if(t&&this.el.prompt.textContent!==t)this.el.prompt.textContent=t;
    }
    toast(text){
        if(!this.el)return;
        this.el.toast.textContent=text;
        this.el.toast.classList.remove('hidden','ow-hidden');
        // Reinicia a animação de entrada a cada notificação.
        this.el.toast.style.animation='none';void this.el.toast.offsetWidth;
        this.el.toast.style.animation='';
        this.toastClock=4.5;
    }
    flash(text){
        const m=this.panel?.querySelector('.msg');
        if(m)m.textContent=text;else this.toast(text);
    }
    onKey(e){
        if(e.code==='Escape'&&this.panel){
            e.preventDefault();e.stopImmediatePropagation();this.closePanel();return;
        }
        if(e.repeat||(e.code!=='KeyK'&&e.code!=='KeyX'))return;
        const g=this.game;
        if(g.loadingActive||(g.isPaused&&!this.panel))return;
        e.preventDefault();
        if(this.panel){this.closePanel();return;}
        if(e.code==='KeyX'){this.openJobMenu();return;}
        if(this.nearPlace)this.openPanel(this.nearPlace);
        else if(this.doorPlace)this.toast('Entre pela porta (E): '+this.doorPlace.name);
        else this.openPanel(null,'progress'); // resumo de saldo/progresso (sem trabalhos)
    }
    /** Menu dos trabalhos do veículo atual (tecla X). */
    openJobMenu(){
        const g=this.game;
        if(g.mode!=='driving'||!g.playerCar){this.toast('Entre em um veículo de trabalho (táxi, moto de entrega, van ou limusine) e aperte X.');return;}
        if(!this.job&&!DriverOpenWorld.vehicleJobs(g.playerCar).length){
            this.toast('Este veículo não oferece trabalho. Procure um táxi, moto de entrega, van ou limusine.');return;}
        this.openPanel(null,'vjobs');
    }
    openPanel(place,tab){
        if(typeof document==='undefined')return;
        const g=this.game;
        if(this.panel)this.closePanel();
        this.panelPlace=place||null;
        this.tab=tab||(place?'place':'progress');
        for(const k of Object.keys(g.input||{}))g.input[k]=false;
        this._wasPaused=g.isPaused;
        g.isPaused=true;
        const d=document.createElement('div');d.id='ow-panel';
        d.addEventListener('click',ev=>{
            const b=ev.target.closest('button[data-a]');
            if(b){const a=b.dataset.a;let arg=b.dataset.arg;
                if(a==='close')return this.closePanel();
                if(a==='tab'){this.tab=arg;return this.renderPanel();}
                if(a==='filter'){this.filters[arg]=!this.filters[arg];return this.renderPanel();}
                if(a==='saveExport')return this.saveExportR98();
                if(a==='saveImport')return this.saveImportR98();
                if(a==='buyCar'){const sel=d.querySelector('select[data-color="'+arg+'"]');
                    arg={model:arg,color:Number(sel?.value)};}
                this.service(a,arg);
            }else if(ev.target===d)this.closePanel();
        });
        document.body.appendChild(d);this.panel=d;
        this.renderPanel();
    }
    /** R98/CP13: exporta campanha+economia em um único arquivo. */
    saveExportR98(){
        if(typeof DriverSaveBundleR98==='undefined'||!this.economy.storage)return;
        const blob=new Blob([DriverSaveBundleR98.exportBundle(this.economy.storage)],{type:'application/json'});
        const a=document.createElement('a');a.href=URL.createObjectURL(blob);
        a.download='driver2-save.json';a.click();
        setTimeout(()=>URL.revokeObjectURL(a.href),2000);
        this.toast?.('Save exportado.');
    }
    saveImportR98(){
        if(typeof DriverSaveBundleR98==='undefined')return;
        const inp=document.createElement('input');inp.type='file';inp.accept='.json,application/json';
        inp.onchange=async()=>{
            const f=inp.files?.[0];if(!f)return;
            const r=DriverSaveBundleR98.importBundle(this.economy.storage,await f.text());
            if(r.ok){this.toast?.('Save importado. Recarregando…');setTimeout(()=>location.reload(),900);}
            else this.toast?.('Importação recusada: '+r.error);
        };
        inp.click();
    }
    closePanel(){
        if(!this.panel)return;
        this.panel.remove();this.panel=null;
        this.game.isPaused=!!this._wasPaused;
        this.game.lastTime=performance.now();
    }
    renderPanel(){
        const d=this.panel;if(!d)return;
        const e=this.economy,g=this.game,p=this.panelPlace;
        const F=DriverEconomy.format;
        const btn=(a,arg,label,dis=false,alt=false)=>
            `<button data-a="${a}" data-arg="${arg??''}"${dis?' disabled':''}${alt?' class="alt"':''}>${label}</button>`;
        const row=(l,r)=>`<div class="row"><div>${l}</div><div>${r}</div></div>`;
        const car=this.serviceCar();
        let body='';
        if(this.tab==='jobs')this.tab='vjobs';       // legado
        if(this.tab==='map')this.tab='progress';     // o mapa agora é a tecla Tab
        const tabs=this.tab==='vjobs'?'':[['place',p?p.name:null],['progress','Resumo']]
            .filter(t=>t[1]).map(([k,l])=>btn('tab',k,l,false,this.tab!==k)).join('');
        if(this.tab==='vjobs'){
            const list=DriverOpenWorld.vehicleJobs(car);
            body='<small>Trabalho deste veículo: começa aqui, sem ir a nenhum balcão. Só no passeio livre.</small>';
            if(this.job)body+=row('Em andamento: '+DriverOpenWorld.JOBS[this.job.type].label,
                btn('cancelJob','','Cancelar atividade',false,true));
            for(const k of list){const j=DriverSideActivities.DEF[k];
                const lock=this.lockReason('jobs',k),done=e.state.stats['done_'+k]||0;
                body+=row(`${j.icon} <b>${j.label}</b> <small style="color:#fbbf24">${'★'.repeat(j.difficulty||1)}</small><br><small>${j.desc}${lock?' • '+lock:''}${done?' • concluída '+done+'×':''}</small>`,
                    btn('job',k,this.job?'Em andamento':'Iniciar',!!lock||!!this.job||g.missionActive));
            }
            if(!list.length&&!this.job)body+='<small>Este veículo não oferece trabalho.</small>';
        }else if(this.tab==='place'&&p){
            if(p.kind==='business')body=this.renderBusiness(p,car,btn,row,F);
            else body=this.renderProperty(p,btn,row,F);
        }else if(this.tab==='progress'){
            const s=e.state,cat=DriverOpenWorld.propertyCatalog();
            const owned=Object.keys(s.properties).map(id=>cat[id]?.name||id);
            body=row('Saldo',F(s.balance))+row('Patrimônio',F(e.netWorth(cat)))+
                row('Total ganho / gasto',F(s.stats.earned)+' / '+F(s.stats.spent))+
                row('Missões da campanha (desbloqueios)',String(this.progress().story)+
                    ' • próximos níveis: 2 e 5 missões')+
                row('Atividades concluídas',String(s.stats.jobsDone||0))+
                row('Colecionáveis encontrados',String(s.stats.collected||0))+
                row('Propriedades ('+owned.length+')','<small>'+(owned.join(', ')||'nenhuma')+'</small>')+
                row('Veículos comprados ('+s.vehicles.length+')','<small>'+
                    (s.vehicles.map(v=>v.name||v.model).join(', ')||'nenhum')+'</small>')+
                row('Garagem','<small>'+(g.tannerGarage?.cars.length||0)+' / '+this.garageCapacity()+' vagas</small>')+
                row('Melhorias','<small>motor '+(s.upgrades.engine||0)+' • freios '+(s.upgrades.brakes||0)+
                    ' • suspensão '+(s.upgrades.suspension||0)+'</small>')+
                this.renderJournal(row)+
                '<div style="margin:10px 0"><button data-a="saveExport">Exportar save</button> '+
                '<button data-a="saveImport">Importar save</button></div>'+
                '<h3 style="font-size:14px;margin-top:10px">Últimas transações</h3>'+
                (s.transactions.slice(-10).reverse().map(t=>row('<small>'+t.reason+'</small>',
                    '<b style="color:'+(t.amount>=0?'#4ade80':'#fb7185')+'">'+(t.amount>=0?'+':'')+F(t.amount)+'</b>')).join('')||
                    '<small>Nenhuma transação ainda.</small>');
        }
        d.innerHTML=`<div class="box" role="dialog" aria-label="Painel"><h3>${this.tab==='vjobs'?'Trabalho: '+(car?.name||'veículo'):p&&this.tab==='place'?p.name:'Resumo de Tanner'}</h3>
<div style="display:flex;justify-content:space-between"><small>Saldo: <b style="color:#4ade80">${F(e.balance)}</b></small>
<small>Esc fecha</small></div><div class="tabs">${tabs}</div><div class="msg"></div>${body}
<div style="text-align:right;margin-top:10px">${btn('close','','Fechar',false,true)}</div></div>`;
    }
    /** R95: diário de missões da campanha (concluída / próxima / bloqueada). */
    renderJournal(row){
        if(typeof DriverCampaignFlow==='undefined')return '';
        const done=this.game.completedMissions||new Set();
        const cur=this.game.currentCityKey;
        const j=DriverCampaignFlow.journal(done,DriverOpenWorld.missionReward);
        const icon={done:'✅',next:'▶️',locked:'🔒'};
        let h='<h3 style="font-size:14px;margin-top:10px">Diário de missões</h3>';
        for(const ch of j){
            const total=ch.missions.length,n=ch.missions.filter(m=>m.state==='done').length;
            h+=row('<b>'+ch.title+'</b>'+(ch.chapter===cur?' <small>(você está aqui)</small>':''),
                '<small>'+n+'/'+total+'</small>');
            h+=ch.missions.map(m=>'<small style="display:block;margin-left:8px">'+icon[m.state]+' '+m.title+
                (m.state==='done'?'':' • $'+m.reward)+'</small>').join('');
        }
        return h;
    }
    renderBusiness(p,car,btn,row,F){
        const e=this.economy,u=e.state.upgrades,disc=this.discount();
        let b='';
        if(p.type==='oficina'){
            b+=row('Reparar motor e carroceria'+(car?` <small>(${Math.round(car.damage||0)}% dano)</small>`:''),
                btn('repair','',car?F(this.repairCost(car)):'Sem carro',!car||(car.damage||0)<1));
            b+=row('Recuperar pneus e calotas',btn('tires','',car?F(Math.round(40*Math.max(0,4-(car.hubcaps??4))*disc)):'Sem carro',
                !car||car.bodyStyle==='motorcycle'||(car.hubcaps??4)>=4));
            b+=row('Pintura ('+F(Math.round(150*disc))+')',DriverOpenWorld.COLORS.map(([n,h])=>
                `<button data-a="paint" data-arg="${h}" title="${n}" ${car?'':'disabled'} style="background:#${h.toString(16).padStart(6,'0')};width:24px;height:22px"></button>`).join(' '));
            for(const [k,l] of [['engine','Motor (+velocidade/aceleração)'],['brakes','Freios'],['suspension','Suspensão (aderência)']]){
                const lvl=u[k]||0;
                b+=row(l+` <small>nível ${lvl}/3</small>`,btn('upgrade',k,lvl>=3?'Máximo':
                    F(Math.round(DriverOpenWorld.UPGRADE_PRICES[lvl]*disc)),lvl>=3));
            }
            if(disc<1)b+='<small>Desconto de dono da oficina de Havana aplicado.</small>';
            if(car)b+='<small>Dirigibilidade atual: '+DriverOpenWorld.handlingFor(car).label+'.</small>';
        }else if(p.type==='concessionaria'){
            const garage=this.game.tannerGarage;
            b+=`<small>Garagem: ${garage?.cars.length||0}/${this.garageCapacity()} vagas. Carros comprados vão para a garagem de Tanner.</small>`;
            for(const m of DriverOpenWorld.DEALER){
                const hp=DriverOpenWorld.HANDLING[m.bodyStyle]||DriverOpenWorld.HANDLING.muscle;
                b+=row(`<b>${m.name}</b> <small>${F(m.price)}</small><br><small>${m.info} Vel. ${m.maxSpeed} • Acel. ${m.accel} • Freio ${Math.round(hp.brake*100)}% • Aderência ${Math.round(hp.grip*100)}%</small>`,
                    `<select data-color="${m.model}" style="color:#0f172a;font-size:11px">${DriverOpenWorld.COLORS.map(([n,h])=>`<option value="${h}">${n}</option>`).join('')}</select> `+
                    (this.lockReason('dealer',m.model)?'<small>'+this.lockReason('dealer',m.model)+'</small>':
                    btn('buyCar',m.model,'Comprar',!e.canAfford(m.price))));
            }
            if(e.state.vehicles.length){
                b+='<h3 style="font-size:14px;margin-top:10px">Vender (60% do preço)</h3>';
                for(const v of e.state.vehicles)
                    b+=row(v.name||v.model,btn('sellCar',v.id,'Vender '+F(Math.round(v.price*.6))));
            }
        }else if(p.type==='posto'){
            const s=e.state;
            b+=row(`Abastecer <small>(${Math.round(s.fuel)}%)</small>`,btn('refuel','',F(e.refuelCost(3)),e.refuelCost(3)<=0));
            b+=row('Lavagem e calibragem',btn('wash','','$15',!car));
            b+=row('Consumo de combustível <small>(desligado = experiência clássica)</small>',
                btn('fuelToggle','',s.settings.fuelEnabled?'Ligado':'Desligado',false,!s.settings.fuelEnabled));
        }else if(p.type==='restaurante'||p.type==='loja'){
            b+=row('Café',btn('food','cafe','$6'));
            b+=row('Lanche',btn('food','lanche','$12'));
            b+=row('Refeição completa',btn('food','refeicao','$28'));
            b+='<small>Comida dá fôlego extra de corrida a pé (+15% por 60–120 s).</small>';
            if(p.type==='restaurante')
                b+='<small>Entregas: pegue a moto de entrega estacionada aqui e aperte X.</small>';
        }else if(p.type==='taxi'){
            b+='<small>Ponto de táxi: pegue o táxi da empresa na frente (ou qualquer táxi da cidade), entre e aperte X.</small>';
        }else if(p.type==='transportadora'){
            b+='<small>Pegue a van estacionada na frente, entre e aperte X para escolher um frete.</small>';
        }
        const jobs=DriverOpenWorld.JOB_GIVERS[p.type]||[];
        if(jobs.length){
            b+='<h3 style="font-size:14px;margin-top:10px">Serviços oferecidos aqui</h3>';
            for(const k of jobs){
                const j=DriverSideActivities.DEF[k],lock=this.lockReason('jobs',k),req=this.jobRequirement(k);
                b+=row(`${j.icon} <b>${j.label}</b><br><small>${j.desc}${lock?' • '+lock:req?' • '+req:''}</small>`,
                    btn('job',k,this.job?'Em andamento':'Aceitar',!!lock||!!req||!!this.job));
            }
        }
        return b;
    }
    renderProperty(p,btn,row,F){
        const e=this.economy,def=p.def,owned=e.owns(def.id);
        let b=row('Preço',F(def.price))+
            row('Renda por dia de jogo (5 min)',def.income?F(def.income):'—')+
            row('Vagas extras na garagem',String(def.garageSlots||0))+
            row('Salvar o jogo aqui',def.save?'Sim (a pé, tecla F)':'Não');
        if(def.contract)b+=row('Contrato exclusivo',DriverOpenWorld.JOBS[def.contract].label);
        if(def.discount)b+=row('Benefício','50% de desconto nas oficinas');
        const lockP=this.lockReason('properties',def.id);
        if(!owned)b+=lockP?row('<b>Comprar imóvel</b>','<small>'+lockP+'</small>'):
            row('<b>Comprar imóvel</b>',btn('buyProperty',def.id,'Comprar '+F(def.price),!e.canAfford(def.price)));
        else{
            const pend=e.state.properties[def.id]?.pendingIncome||0;
            if(def.income)b+=row('Renda acumulada',btn('collect',def.id,'Retirar '+F(pend),!pend));
            if(def.contract)b+=row('Iniciar contrato',btn('job',def.contract,'Iniciar',
                !!this.jobRequirement(def.contract)||!!this.job));
            b+=row('Vender (60%)',btn('sellProperty',def.id,'Vender '+F(Math.round(def.price*.6)),false,true));
        }
        return b;
    }
    routeMeters(p,t){
        const path=this.route?.path;
        return Math.round(path?DriverOpenWorld.pathLength(path,p):Math.hypot(t.x-p.x,t.z-p.z));
    }
    drawRadar(ctx,pos,scale,label){
        if(!ctx)return;
        ctx.font='bold 13px sans-serif';ctx.textAlign='center';
        for(const p of this.places){
            const f=p.kind==='property'?'propriedades':DriverOpenWorld.BUSINESS[p.type].filter;
            if(!this.filters[f])continue;
            const x=(p.x-pos.x)*scale,z=-(p.z-pos.z)*scale;
            if(Math.abs(x)>400||Math.abs(z)>400)continue;
            if(p.kind==='property'){
                ctx.fillStyle=this.economy.owns(p.id)?'#34d399':'#e2e8f0';
                label('$',x,z+4);
            }else{
                const business=DriverOpenWorld.BUSINESS[p.type];
                ctx.fillStyle='#091522';ctx.beginPath();ctx.arc(x,z,5.5,0,Math.PI*2);ctx.fill();
                ctx.strokeStyle=business.radar;ctx.lineWidth=1.5;ctx.stroke();
                ctx.fillStyle=business.radar;ctx.font='bold 9px sans-serif';
                label(({oficina:'W',posto:'F',loja:'C',restaurante:'R',hospital:'+',delegacia:'P',taxi:'T',concessionaria:'V',transportadora:'E',clube:'★'})[p.type]||'•',x,z+3);
                ctx.font='bold 13px sans-serif';
            }
        }
        const t=this.navTarget();
        if(t&&(this.filters.trabalhos||!this.job)){
            const x=(t.x-pos.x)*scale,z=-(t.z-pos.z)*scale;
            const color='#fbbf24';
            if(typeof DriverHudR92!=='undefined')DriverHudR92.drawGpsRoute(ctx,pos,scale,t,this.route?.path);
            else{
                ctx.strokeStyle=color;ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(0,0);
                if(this.route?.path)for(const n of this.route.path)ctx.lineTo((n.x-pos.x)*scale,-(n.z-pos.z)*scale);
                else{ctx.setLineDash([5,5]);ctx.lineTo(x,z)}
                ctx.stroke();ctx.setLineDash([]);
            }
            ctx.fillStyle='#0b1725';ctx.beginPath();ctx.arc(x,z,7,0,Math.PI*2);ctx.fill();
            ctx.strokeStyle=color;ctx.lineWidth=2;ctx.stroke();
            ctx.beginPath();ctx.arc(x,z,2.5,0,Math.PI*2);ctx.fillStyle=color;ctx.fill();
        }
        // Colecionáveis só aparecem no radar quando muito próximos (pista).
        if(this.filters.secretos)for(const c of this.collectibles||[]){
            if(c.taken)continue;
            const d=Math.hypot(c.x-pos.x,c.z-pos.z);
            if(d>70)continue;
            ctx.fillStyle='#fbbf24';
            label('◆',(c.x-pos.x)*scale,-(c.z-pos.z)*scale+4);
        }
    }
}
if(typeof window!=='undefined')window.DriverOpenWorld=DriverOpenWorld;
