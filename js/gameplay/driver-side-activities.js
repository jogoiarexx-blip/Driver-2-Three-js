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
        taxi:{label:'Táxi',icon:'🚕',desc:'Leve passageiros ao destino.',need:'car',difficulty:1,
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
        perseguicao:{label:'Perseguição',icon:'🚨',desc:'Intercepte o carro suspeito e danifique-o.',need:'car',difficulty:3,
            base:320,perMeter:0},
        fuga:{label:'Fuga',icon:'💨',desc:'Você está sendo procurado: despiste a polícia.',need:'car',difficulty:3,
            base:350,perMeter:0},
        turismo:{label:'Transporte turístico',icon:'📸',desc:'Três paradas em pontos da cidade.',need:'car',difficulty:1,
            base:150,perMeter:.6},
        drift:{label:'Desafio de drift',icon:'🌀',desc:'Some 900 pontos de derrapagem em 45 s.',need:'car',difficulty:2,
            base:200,perMeter:0},
        estacionamento:{label:'Desafio de estacionamento',icon:'🅿',desc:'Pare alinhado dentro da vaga.',need:'car',difficulty:2,
            base:160,perMeter:0}
    };
    static ORDER=['taxi','pizza','transporte','contrarrelogio','recuperacao','guincho',
        'ambulancia','vip','perseguicao','fuga','turismo','drift','estacionamento'];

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
            job.stages=[{kind:'ram',id:'deliver',car,need:(car.damage||0)+35,
                text:'Abalroe o suspeito',time:75}];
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
    static release(job){
        if(!job)return;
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
