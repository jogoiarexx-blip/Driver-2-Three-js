/**
 * CP07 — Atividades secundárias modulares (R89).
 *
 * Cada atividade é uma lista de ETAPAS genéricas, avaliadas por quadro:
 *   goto     ir até um ponto (parar ou só passar, conforme hold/maxSpeed)
 *   enter    assumir o volante de um carro indicado
 *   tow      engatar (aproximar devagar) e rebocar um carro até o destino
 *   ram      abalroar um veículo-alvo até danificá-lo
 *   drift    acumular pontos derrapando
 *   park     estacionar alinhado dentro da vaga
 *   escape   perder a polícia (nível de procurado volta a zero)
 *
 * Toda atividade tem: condição de início (veículo exigido, passeio livre),
 * objetivo, dificuldade, recompensa, cronômetro, derrota (tempo, abandono,
 * veículo destruído, alvo perdido) e repetição ilimitada. Pagamento por id
 * único em DriverEconomy: nunca paga duas vezes. Uma missão principal
 * cancela a atividade sem alterar a campanha.
 */
class DriverSideActivities {
    static DEF={
        taxi:{label:'Táxi',icon:'🚕',desc:'Entre em qualquer táxi e aperte X. Leve passageiros ao destino.',need:'taxi',difficulty:1,
            base:90,perMeter:.9},
        pizza:{label:'Entrega de pizza',icon:'🍕',desc:'Entregas rápidas de motocicleta.',need:'motorcycle',difficulty:1,
            base:60,perMeter:.8},
        transporte:{label:'Transportadora',icon:'📦',desc:'Leve mercadorias de van ou caminhonete.',need:'truck',difficulty:1,
            base:140,perMeter:1.1},
        contrarrelogio:{label:'Contrarrelógio',icon:'⏱',desc:'Passe por 5 checkpoints antes do tempo.',need:'car',difficulty:2,
            base:180,perMeter:.5},
        recuperacao:{label:'Recuperação de veículo',icon:'🔑',desc:'Encontre o carro pedido e leve-o ao cliente.',need:'any',difficulty:2,
            base:220,perMeter:.7},
        guincho:{label:'Guincho',icon:'🪝',desc:'Engate um carro quebrado e reboque até a oficina.',need:'truck',difficulty:2,
            base:200,perMeter:1.0},
        ambulancia:{label:'Ambulância',icon:'🚑',desc:'Paciente urgente: leve-o ao hospital, sem bater.',need:'truck',difficulty:3,
            base:160,perMeter:1.2},
        vip:{label:'Motorista particular',icon:'🎩',desc:'Leve um VIP com conforto: sem batidas, sem excesso.',need:'limo',difficulty:2,
            base:260,perMeter:1.3},
        perseguicao:{label:'Policial: perseguição',icon:'🚨',desc:'Trabalhe como policial: intercepte o carro do suspeito e force-o a parar.',need:'car',difficulty:3,
            base:320,perMeter:0},
        fuga:{label:'Fuga',icon:'💨',desc:'Você está sendo procurado: despiste a polícia.',need:'car',difficulty:3,
            base:350,perMeter:0},
        turismo:{label:'Transporte turístico',icon:'📸',desc:'Em um táxi, aperte X. Três paradas em pontos da cidade.',need:'taxi',difficulty:1,
            base:150,perMeter:.6},
        drift:{label:'Desafio de drift',icon:'🌀',desc:'Some 900 pontos de derrapagem em 45 s.',need:'car',difficulty:2,
            base:200,perMeter:0},
        estacionamento:{label:'Desafio de estacionamento',icon:'🅿',desc:'Pare alinhado dentro da vaga.',need:'car',difficulty:2,
            base:160,perMeter:0},
        corrida:{label:'Corrida de rua',icon:'🏁',desc:'Vença um piloto da IA por 4 checkpoints.',need:'car',difficulty:3,
            base:420,perMeter:.6}
    };
    static ORDER=['taxi','pizza','transporte','contrarrelogio','recuperacao','guincho',
        'ambulancia','vip','perseguicao','fuga','turismo','drift','estacionamento','corrida'];

    static pay(type,meters,timeLeft,quality=1){
        const d=this.DEF[type];
        if(!d||!Number.isFinite(meters))return 0;
        const bonus=Math.max(0,Math.min(60,Number(timeLeft)||0))*2;
        const q=Math.max(.3,Math.min(1,Number(quality)||0));
        return Math.round((d.base+Math.max(0,meters)*d.perMeter+bonus)*q);
    }
    static travelTime(meters,speed=12,extra=30){
        return Math.round(Math.max(0,meters)/speed+extra);
    }

    /** Requisito de veículo; devolve texto do motivo ou null. */
    static requirement(game,type){
        const d=this.DEF[type];if(!d)return 'Atividade desconhecida.';
        const car=game.mode==='driving'?game.playerCar:null;
        if(d.need==='any')return car?.isPolice?'Saia da viatura policial.':null;
        if(!car)return 'Entre em um veículo.';
        if(car.isPolice)return 'Viaturas policiais não fazem trabalhos civis.';
        if(d.need==='taxi'&&!(car.isTaxi===true||/T[ÁA]XI/i.test(String(car.name||''))))return 'Requer um táxi: ache um no trânsito ou no ponto de táxi.';
        if(d.need==='motorcycle'&&car.bodyStyle!=='motorcycle')return 'Requer motocicleta.';
        if(d.need==='truck'&&car.bodyStyle!=='truck')return 'Requer van ou caminhonete.';
        if(d.need==='limo'&&car.bodyStyle!=='limo')return 'Requer limusine.';
        return null;
    }
    static civilianCars(game,from,min,max){
        return (game.vehicles||[]).filter(v=>v&&v!==game.playerCar&&!v.isPolice&&
            !v.isTarget&&!v.isSecret&&!v.missionParked&&v.bodyStyle!=='bus'&&
            (v.damage||0)<60&&v.root?.parent&&
            Math.hypot(v.x-from.x,v.z-from.z)>=min&&Math.hypot(v.x-from.x,v.z-from.z)<=max);
    }

    /** Monta a atividade. Retorna {ok,job} ou {ok:false,error}. */
    static build(ow,type){
        const g=ow.game,pos=ow.playerPos(),D=this.DEF[type];
        const spot=(from,a,b,ex)=>ow.pickSpot(from,a,b,ex);
        const P=s=>({x:s.lx,z:s.lz});
        const job={type,stages:[],meters:0,quality:1,timeLeft:0,
            car:g.playerCar||null,startDamage:g.playerCar?.damage||0};
        const err=e=>({ok:false,error:e});
        switch(type){
        case 'taxi':case 'vip':{
            const a=spot(pos,40,160);if(!a)return err('Nenhum passageiro por perto.');
            const b=spot(P(a),type==='vip'?200:140,type==='vip'?480:420,a);
            if(!b)return err('Nenhum destino alcançável encontrado.');
            job.meters=Math.hypot(b.lx-a.lx,b.lz-a.lz);
            job.stages=[
                {kind:'goto',id:'pickup',target:P(a),hold:1.2,text:type==='vip'?'Busque o VIP':'Busque o passageiro',
                    time:this.travelTime(Math.hypot(a.lx-pos.x,a.lz-pos.z),12,35)},
                {kind:'goto',id:'deliver',target:P(b),hold:1.2,text:'Leve ao destino',
                    time:this.travelTime(job.meters,type==='vip'?11:12,30)}];
            if(type==='vip')job.comfort=true;
            break;}
        case 'pizza':case 'transporte':case 'ambulancia':{
            if(type==='ambulancia'){
                const a=spot(pos,50,200);if(!a)return err('Nenhum chamado por perto.');
                const b=spot(P(a),180,420,a);if(!b)return err('Hospital inacessível.');
                job.meters=Math.hypot(b.lx-a.lx,b.lz-a.lz);
                job.stages=[
                    {kind:'goto',id:'pickup',target:P(a),hold:2,text:'Busque o paciente',
                        time:this.travelTime(Math.hypot(a.lx-pos.x,a.lz-pos.z),13,25)},
                    {kind:'goto',id:'deliver',target:P(b),hold:1.5,text:'Leve ao hospital',
                        time:this.travelTime(job.meters,14,18)}];
                job.fragile=true;
                break;
            }
            const b=spot(pos,140,420);if(!b)return err('Nenhum destino alcançável encontrado.');
            job.meters=Math.hypot(b.lx-pos.x,b.lz-pos.z);
            job.stages=[{kind:'goto',id:'deliver',target:P(b),hold:1.2,
                text:type==='pizza'?'Entregue a pizza':'Entregue a carga',
                time:this.travelTime(job.meters)}];
            break;}
        case 'turismo':{
            let from=pos,prev=null;const stops=[];
            for(let i=0;i<3;i++){
                const s=spot(from,110,280,prev);if(!s)break;
                stops.push(s);job.meters+=Math.hypot(s.lx-from.x,s.lz-from.z);
                from=P(s);prev=s;
            }
            if(stops.length<3)return err('Pontos turísticos insuficientes.');
            job.stages=stops.map((s,i)=>({kind:'goto',id:i<2?'stop':'deliver',target:P(s),hold:3,
                text:'Parada turística '+(i+1)+'/3 (pare 3 s)',
                time:this.travelTime(Math.hypot(s.lx-(i?stops[i-1].lx:pos.x),s.lz-(i?stops[i-1].lz:pos.z)),12,25)}));
            break;}
        case 'contrarrelogio':{
            let from=pos,prev=null,total=0;const cps=[];
            for(let i=0;i<5;i++){
                const s=spot(from,80,170,prev);if(!s)break;
                cps.push(s);total+=Math.hypot(s.lx-from.x,s.lz-from.z);
                from=P(s);prev=s;
            }
            if(cps.length<5)return err('Circuito indisponível aqui.');
            job.meters=total;
            job.stages=cps.map((s,i)=>({kind:'goto',id:i<4?'checkpoint':'deliver',target:P(s),
                hold:0,radius:11,maxSpeed:Infinity,text:'Checkpoint '+(i+1)+'/5'}));
            job.timeLeft=this.travelTime(total,15,12);
            break;}
        case 'recuperacao':{
            const cars=this.civilianCars(g,pos,60,320);
            if(!cars.length)return err('Nenhum carro procurado nas redondezas.');
            const car=cars[Math.floor(Math.random()*cars.length)];
            const b=spot({x:car.x,z:car.z},150,400);if(!b)return err('Cliente inacessível.');
            car.missionParked=true;car.speed=0;
            job.target=car;job.meters=Math.hypot(b.lx-car.x,b.lz-car.z);
            job.stages=[
                {kind:'enter',id:'pickup',car,text:'Encontre e entre no '+String(car.name||'carro').slice(0,24),
                    time:this.travelTime(Math.hypot(car.x-pos.x,car.z-pos.z),7,45)},
                {kind:'goto',id:'deliver',target:P(b),hold:1.2,text:'Entregue ao cliente',
                    time:this.travelTime(job.meters,12,30)}];
            break;}
        case 'guincho':{
            const cars=this.civilianCars(g,pos,60,300);
            if(!cars.length)return err('Nenhum carro quebrado por perto.');
            const car=cars[Math.floor(Math.random()*cars.length)];
            const shop=ow.places.find(p=>p.type==='oficina');
            const b=shop?{lx:shop.lane.x,lz:shop.lane.z}:spot({x:car.x,z:car.z},150,380);
            if(!b)return err('Oficina inacessível.');
            car.missionParked=true;car.speed=0;car.damage=Math.max(car.damage||0,55);
            job.target=car;job.meters=Math.hypot(b.lx-car.x,b.lz-car.z);
            job.stages=[
                {kind:'tow',id:'pickup',car,text:'Encoste devagar no carro quebrado',
                    time:this.travelTime(Math.hypot(car.x-pos.x,car.z-pos.z),11,35)},
                {kind:'goto',id:'deliver',target:{x:b.lx,z:b.lz},hold:1.2,text:'Reboque até a oficina',
                    time:this.travelTime(job.meters,9,40)}];
            break;}
        case 'perseguicao':{
            const all=this.civilianCars(g,pos,70,260);
            // Prefere quem já está rodando; parado no semáforo também serve.
            const moving=all.filter(v=>Math.abs(v.speed||0)>2);
            const cars=moving.length?moving:all;
            if(!cars.length)return err('Nenhum suspeito em circulação.');
            const car=cars[Math.floor(Math.random()*cars.length)];
            job.target=car;job.meters=0;
            job.stages=[{kind:'ram',id:'catch',car,need:(car.damage||0)+35,
                text:'Policial: abalroe o suspeito para detê-lo',time:75}];
            // R94/R95: depois de detido, leve-o à delegacia (a cadeia).
            const jail=(ow.places||[]).find(p=>p.type==='delegacia');
            if(jail){
                job.stages.push({kind:'goto',id:'deliver',target:{x:jail.lane.x,z:jail.lane.z},
                    hold:1.2,radius:9,text:'Suspeito detido! Leve-o à delegacia',
                    time:this.travelTime(Math.hypot(jail.lane.x-pos.x,jail.lane.z-pos.z),9,60)});
                job.jailed=true;
            }else job.stages[0].id='deliver';
            car._cp07Suspect=true;
            break;}
        case 'fuga':{
            job.stages=[{kind:'escape',id:'deliver',text:'Despiste a polícia',time:150}];
            g.felony=Math.max(g.felony||0,70);
            break;}
        case 'drift':{
            job.stages=[{kind:'drift',id:'deliver',need:900,text:'Derrape! Pontos',time:45}];
            break;}
        case 'estacionamento':{
            const s=spot(pos,50,160);if(!s)return err('Nenhuma vaga por perto.');
            // Vaga alinhada com a rua: o eixo da faixa vem do ponto candidato.
            const along=Math.abs(Math.sin(s.heading||0))>.5?0:Math.PI/2;
            job.stages=[{kind:'park',id:'deliver',target:P(s),heading:along,
                text:'Estacione alinhado na vaga',time:this.travelTime(Math.hypot(s.lx-pos.x,s.lz-pos.z),10,35)}];
            break;}
        case 'corrida':{
            if(typeof DriverPursuitNavigation==='undefined')return err('Navegação indisponível.');
            const rivals=this.civilianCars(g,pos,12,90).filter(v=>v.bodyStyle!=='truck');
            if(!rivals.length)return err('Nenhum piloto por perto para desafiar.');
            const rival=rivals.sort((a,b)=>Math.hypot(a.x-pos.x,a.z-pos.z)-Math.hypot(b.x-pos.x,b.z-pos.z))[0];
            let from=pos,prev=null;const cps=[];
            for(let i=0;i<4;i++){
                const c=spot(from,100,190,prev);if(!c)break;
                cps.push(c);job.meters+=Math.hypot(c.lx-from.x,c.lz-from.z);from=P(c);prev=c;
            }
            if(cps.length<4)return err('Circuito indisponível aqui.');
            // O rival segue o caminho A* pelas ruas, ponto a ponto.
            const route=this.racePath(g.city,{x:rival.x,z:rival.z},cps.map(P));
            if(!route)return err('O rival não tem rota até o circuito.');
            const way=route.way;job.rivalCpEnds=route.ends;
            rival.scriptedDrive={waypoints:way,index:0,done:false,
                maxSpeed:Math.min(31,Math.max(24,(rival.maxSpeed||40)*.62)),waitSeconds:3};
            rival._cp07Rival=true;
            job.rival=rival;job.rivalStart={x:rival.x,z:rival.z};
            job.stages=cps.map((c,i)=>({kind:'goto',id:i<3?'checkpoint':'deliver',target:P(c),
                hold:0,radius:11,maxSpeed:Infinity,text:'Corrida: checkpoint '+(i+1)+'/4'}));
            job.timeLeft=this.travelTime(job.meters,9,40);
            break;}
        default:return err('Atividade desconhecida.');
        }
        if(!job.stages.length)return err('Atividade indisponível aqui.');
        job.index=0;
        if(!job.timeLeft)job.timeLeft=job.stages[0].time||60;
        job.difficulty=D.difficulty;
        return {ok:true,job};
    }

    static stage(job){return job?.stages?.[job.index]||null;}
    static target(job){
        const s=this.stage(job);if(!s)return null;
        if(s.car&&(s.kind==='enter'||s.kind==='tow'||s.kind==='ram'))return {x:s.car.x,z:s.car.z};
        return s.target||null;
    }
    static angleDiff(a,b){
        let d=((a-b)%(2*Math.PI)+3*Math.PI)%(2*Math.PI)-Math.PI;
        return Math.abs(d);
    }
    /** Libera carros alterados pela atividade. */
    /**
     * Rota do rival por vários checkpoints. O A* parte do cruzamento mais
     * próximo, que pode ficar ATRÁS do carro: nesse caso o 1º nó é
     * descartado (evita meia-volta e corte de esquina fora da faixa).
     */
    static trimPath(path,from){
        if(!path||path.length<2||path.keepFirst)return path;
        const d=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
        return d(from,path[1])<=d(path[0],path[1])+2?path.slice(1):path;
    }
    /** Chave do trecho de rua (entre dois cruzamentos) que contém o ponto. */
    static edgeKeyAt(x,z,step=80){
        const gx=Math.round(x/step)*step,gz=Math.round(z/step)*step;
        if(Math.abs(x-gx)<=Math.abs(z-gz)){
            const z0=Math.floor(z/step)*step;return gx+','+z0+'|'+gx+','+(z0+step);
        }
        const x0=Math.floor(x/step)*step;return x0+','+gz+'|'+(x0+step)+','+gz;
    }
    static edgeKey(a,b){
        const [p,q]=(a.x<b.x||a.x===b.x&&a.z<b.z)?[a,b]:[b,a];
        return p.x+','+p.z+'|'+q.x+','+q.z;
    }
    /**
     * CP09 "recuperar rotas quando bloqueado": A* na grade viária real
     * (mesmas arestas de DriverPursuitNavigation) evitando trechos
     * marcados como engarrafados.
     */
    static planAvoiding(city,from,goal,avoid){
        const N=DriverPursuitNavigation,STEP=N.STEP;
        if(!avoid||!avoid.size)return N.plan(city,from,goal);
        const limit=Math.min(N.LIMIT,Math.max(80,Number(city.roadExtent)||N.LIMIT));
        const snap=v=>Math.max(-limit,Math.min(limit,Math.round(v/STEP)*STEP));
        let start={x:snap(from.x),z:snap(from.z)};const end={x:snap(goal.x),z:snap(goal.z)};
        // Carro DENTRO de um trecho engarrafado: partir do cruzamento que
        // fica atrás dele (meia-volta), nunca atravessar o bloqueio.
        let behind=false;
        const here=this.edgeKeyAt(from.x,from.z,STEP);
        if(avoid.has(here)&&Number.isFinite(from.heading)){
            const [a,b]=here.split('|').map(t=>{const [x,z]=t.split(',').map(Number);return {x,z};});
            const fx=Math.sin(from.heading),fz=Math.cos(from.heading);
            const dot=n=>(n.x-from.x)*fx+(n.z-from.z)*fz;
            start=dot(a)<dot(b)?a:b;behind=true;
        }
        const key=n=>n.x+','+n.z;
        const g=new Map([[key(start),0]]),prev=new Map(),nodes=new Map([[key(start),start]]);
        const open=[{n:start,f:0}],closed=new Set();let found=false;
        while(open.length&&closed.size<200){
            open.sort((a,b)=>a.f-b.f);
            const cur=open.shift().n,k=key(cur);
            if(closed.has(k))continue;
            if(k===key(end)){found=true;break;}
            closed.add(k);
            for(const [dx,dz] of [[STEP,0],[-STEP,0],[0,STEP],[0,-STEP]]){
                const nx={x:cur.x+dx,z:cur.z+dz},nk=key(nx);
                if(Math.abs(nx.x)>limit||Math.abs(nx.z)>limit||closed.has(nk))continue;
                if(avoid.has(this.edgeKey(cur,nx))||!N.edge(city,cur,nx))continue;
                const cost=g.get(k)+STEP;
                if(cost>=(g.get(nk)??Infinity))continue;
                g.set(nk,cost);prev.set(nk,k);nodes.set(nk,nx);
                open.push({n:nx,f:cost+Math.abs(nx.x-end.x)+Math.abs(nx.z-end.z)});
            }
        }
        if(!found)return null;
        const path=[];let c=key(end);
        while(c!==key(start)){path.push(nodes.get(c));c=prev.get(c);if(!c)return null;}
        path.push(start);path.reverse();path.push({x:goal.x,z:goal.z});
        if(behind)path.keepFirst=true;
        return path;
    }
    static racePath(city,from,targets,avoid=null){
        const way=[],ends=[];let a=from;
        for(const t of targets){
            const path=this.trimPath(this.planAvoiding(city,a,t,avoid),a);
            if(!path)return null;
            way.push(...path.map(n=>({x:n.x,z:n.z})));ends.push(way.length-1);a=t;
        }
        return {way,ends};
    }
    /**
     * Vigia do rival: parado >3 s após a largada (batida, carro na frente),
     * replaneja a partir da posição atual até os checkpoints restantes.
     * Nunca teletransporta. 3 falhas seguidas = rival abandona.
     */
    static watchRival(ow,job,dt){
        const r=job.rival,sd=r?.scriptedDrive;
        if(!sd||sd.done||job.rivalOut||(sd.waitSeconds||0)>0)return;
        // Progresso real (distância restante até a chegada), não velocidade:
        // ir e voltar tentando ultrapassar também é estar travado.
        const left=this.raceStanding(job,{x:0,z:0})?.rival;
        if(job.rivalBest==null||left<job.rivalBest-8){
            job.rivalBest=left;job.rivalStill=0;return;
        }
        job.rivalStill=(job.rivalStill||0)+dt;
        if(job.rivalStill<4)return;
        job.rivalStill=0;job.rivalBest=null;
        r._ovt=null;
        // O trecho onde o rival travou entra na lista de engarrafados.
        job.avoid=job.avoid||new Set();
        job.avoid.add(this.edgeKeyAt(r.x,r.z));
        const next=(job.rivalCpEnds||[]).findIndex(e=>e>=sd.index);
        const rest=job.stages.slice(Math.max(0,next)).map(s=>s.target);
        // Dá ré curta antes de seguir pela rota alternativa.
        const rt=ow.game.trafficAI?.routes?.get?.(r);if(rt)rt.reverseTimer=.8;
        const route=rest.length?this.racePath(ow.game.city,{x:r.x,z:r.z,heading:r.heading},rest,job.avoid):null;
        if(!route){
            job.rivalFails=(job.rivalFails||0)+1;
            if(job.rivalFails>=3){job.rivalOut=true;delete r.scriptedDrive;r._cp07Rival=false;}
            return;
        }
        job.rivalFails=0;job.rivalReplans=(job.rivalReplans||0)+1;
        sd.waypoints=route.way;sd.index=0;
        const offset=job.stages.length-rest.length;
        job.rivalCpEnds=[...Array(offset).fill(-1),...route.ends];
        // Referência para medir avanço depois do desvio (rota mais longa).
        job.rivalLeftAtReplan=this.raceStanding(job,{x:0,z:0})?.rival??null;
        r.missionNavigation=null;
        if(rt)rt.missionNavigation=null;
    }
    /** Distâncias restantes (m) do jogador e do rival na corrida. */
    static raceStanding(job,pos){
        if(!job?.rival)return null;
        let me=0,prev=pos;
        for(let i=job.index;i<job.stages.length;i++){
            const t=job.stages[i].target;me+=Math.hypot(t.x-prev.x,t.z-prev.z);prev=t;
        }
        const r=job.rival,sd=r.scriptedDrive;
        if(job.rivalOut)return {me:Math.round(me),rival:null,position:1,out:true};
        let them=0;prev={x:r.x,z:r.z};
        if(sd&&!sd.done)for(let i=sd.index;i<sd.waypoints.length;i++){
            const w=sd.waypoints[i];them+=Math.hypot(w.x-prev.x,w.z-prev.z);prev=w;
        }
        return {me:Math.round(me),rival:Math.round(them),position:me<=them?1:2};
    }
    static release(job){
        if(!job)return;
        if(job.rival){
            const r=job.rival;
            if(r._cp07Rival){delete r.scriptedDrive;r._cp07Rival=false;r._ovt=null;}
        }
        if(job.target){
            if(job.type!=='perseguicao')job.target.missionParked=false;
            job.target._cp07Suspect=false;job.target._cp07Towed=false;
        }
    }
    /**
     * Avança a atividade. Retorna {event:'fail'|'done'|'stage'|null,text}.
     * Mantém-se puro o suficiente para teste com um jogo simulado.
     */
    static update(ow,job,dt){
        const g=ow.game,s=this.stage(job);
        if(!s)return {event:'done'};
        job.timeLeft-=dt;
        if(job.timeLeft<=0)return {event:'fail',text:'⏱ Tempo esgotado: atividade perdida.'};
        const car=g.mode==='driving'?g.playerCar:null;
        // Abandono: fora do veículo da atividade por mais de 12 s.
        if(s.kind!=='enter'){
            if(!car||car!==job.car){
                job.away=(job.away||0)+dt;
                if(job.away>12)return {event:'fail',text:'Você abandonou o veículo: atividade cancelada.'};
            }else job.away=0;
        }
        if(job.car&&(job.car.damage||0)>=100)return {event:'fail',text:'Veículo destruído: atividade perdida.'};
        if(job.rival&&!job.rivalOut){
            this.watchRival(ow,job,dt);
        }
        if(job.rival&&!job.rivalOut){
            if(!job.rival.root?.parent)return {event:'fail',text:'O rival abandonou a corrida.'};
            if(job.rival.scriptedDrive?.done)
                return {event:'fail',text:'🏁 O rival cruzou a chegada primeiro.'};
        }
        if(job.target&&s.kind!=='ram'&&!job.target.root?.parent)
            return {event:'fail',text:'O carro alvo sumiu: atividade cancelada.'};
        // Qualidade: frágeis (ambulância, VIP) perdem valor com batidas/excesso.
        if(car&&car===job.car){
            const dmg=Math.max(0,(car.damage||0)-job.startDamage);
            if(job.fragile||job.comfort)job.quality=Math.max(.3,1-dmg/40);
            if(job.comfort&&Math.abs(car.speed||0)*3.4>110)
                job.quality=Math.max(.3,job.quality-dt*.05);
        }
        const pos=ow.playerPos();
        const speed=Math.abs(car?.speed||0);
        switch(s.kind){
        case 'goto':{
            const r=s.radius||7.5,max=s.maxSpeed??3.5;
            const ok=car&&Math.hypot(s.target.x-pos.x,s.target.z-pos.z)<r&&speed<max;
            job.hold=ok?(job.hold||0)+dt:0;
            if(job.hold<(s.hold||0)||!ok)return {};
            break;}
        case 'enter':
            if(!(car&&car===s.car))return {};
            job.car=car;job.startDamage=car.damage||0;
            car.missionParked=false;
            break;
        case 'tow':{
            const t=s.car;
            const ok=car&&Math.hypot(t.x-pos.x,t.z-pos.z)<9&&speed<2.5;
            job.hold=ok?(job.hold||0)+dt:0;
            if(job.hold<1)return {};
            t._cp07Towed=true;job.towed=t;
            break;}
        case 'ram':{
            const t=s.car;
            if(!t.root?.parent)return {event:'fail',text:'O suspeito escapou.'};
            if(Math.hypot(t.x-pos.x,t.z-pos.z)>420)return {event:'fail',text:'O suspeito escapou.'};
            if((t.damage||0)<s.need)return {};
            if(job.jailed){t.speed=0;t.missionParked=true;t._cp07Arrested=true;}
            break;}
        case 'drift':
            if(car&&car.isDrifting&&speed>8)job.score=(job.score||0)+dt*speed*1.6;
            if((job.score||0)<s.need)return {};
            break;
        case 'park':{
            const ok=car&&Math.hypot(s.target.x-pos.x,s.target.z-pos.z)<2.6&&speed<.4&&
                Math.min(this.angleDiff(car.heading,s.heading),
                    this.angleDiff(car.heading,s.heading+Math.PI))<.3;
            job.hold=ok?(job.hold||0)+dt:0;
            if(job.hold<1)return {};
            break;}
        case 'escape':
            job.escapeClock=(job.escapeClock||0)+dt;
            if(job.escapeClock<5||(g.felony||0)>0)return {};
            break;
        }
        // Etapa concluída.
        job.hold=0;job.index++;
        const next=this.stage(job);
        if(!next)return {event:'done'};
        if(next.time)job.timeLeft=next.time;
        return {event:'stage',text:next.text};
    }
    /** Reboque: o carro engatado segue 7,5 m atrás do guincho. */
    static updateTow(game,job){
        const t=job?.towed;
        if(!t||!t._cp07Towed||!game.playerCar)return;
        const c=game.playerCar,h=c.heading;
        t.x=c.x-Math.sin(h)*7.5;t.z=c.z-Math.cos(h)*7.5;t.heading=h;t.speed=0;
        t.prevX=t.x;t.prevZ=t.z;t.lateralVelocity=0;
        if(typeof t.updateTransform==='function')t.updateTransform();
    }
}
if(typeof window!=='undefined')window.DriverSideActivities=DriverSideActivities;
