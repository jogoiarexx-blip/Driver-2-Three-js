/**
 * Navegação urbana em uma malha de avenidas espaçadas em 80 unidades.
 * Carros civis respeitam limites e semáforos; viaturas procuram Tanner
 * pelas ruas, mas entram em perseguição direta onde não há prédios.
 * Não depende de módulos/bundlers, compatível com GitHub Pages.
 */
class DriverTrafficAI {
    constructor(city) {
        this.city = city;
        this.routes = new WeakMap();
        this.roadLimit = city.roadExtent || 320;
        this.blockSize = 80;
        this.laneOffset = 4;
        this.policeRoadblocks = [];
        this.policeMemory = new WeakMap();
    }

    reset() {
        this.routes = new WeakMap();
        this.policeMemory = new WeakMap();
    }

    nearestGrid(value) {
        return THREE.MathUtils.clamp(
            Math.round(value / this.blockSize) * this.blockSize,
            -this.roadLimit, this.roadLimit
        );
    }

    positionInLane(axis, sign, road, along) {
        if (axis === 'z') {
            return { x: road + (sign > 0 ? this.laneOffset : -this.laneOffset), z: along };
        }
        return { x: along, z: road + (sign > 0 ? -this.laneOffset : this.laneOffset) };
    }

    getRoute(car) {
        let route = this.routes.get(car);
        if (route) return route;
        // R8: o caminhão vindo do extremo norte usa a pista oeste no
        // sentido sul e depois sai pela ponte transversal de z=240.
        if(this.city?.preset?.id==='chicago'&&!car.scriptedDrive &&
            car.gooseIslandSouthbound &&
            typeof DriverChicagoGooseIslandNorthYard!=='undefined' &&
            DriverChicagoGooseIslandNorthYard.testSouthbound(this.city) &&
            DriverChicagoGooseIslandNorthYard.onNorthernSpine(car.x,car.z) &&
            Math.cos(car.heading)<-.6){
            route={
                axis:'z',sign:-1,
                road:DriverChicagoGooseIslandNorthYard.AXIS_X,
                target:{x:-204,z:240},
                isNorthYardSouth:true,reverseTimer:0,stuckSeconds:0,
                previousX:car.x,previousZ:car.z
            };
            this.routes.set(car,route);
            return route;
        }
        // R6: o furgão do pátio cruza o deck norte na faixa da ilha.
        if(this.city?.preset?.id==='chicago' && !car.scriptedDrive &&
            car.gooseIslandNorthYard &&
            this.city?.chicagoGooseIslandNorthYard?.accessReady &&
            typeof DriverChicagoGooseIslandNorthYard!=='undefined' &&
            DriverChicagoGooseIslandNorthYard.onNorthernSpine(car.x,car.z) &&
            Math.cos(car.heading)>.6){
            route={axis:'z',sign:1,
                road:DriverChicagoGooseIslandNorthYard.AXIS_X,
                target:{x:-196,z:DriverChicagoGooseIslandNorthYard.END_Z},
                isNorthYard:true,reverseTimer:0,stuckSeconds:0,
                previousX:car.x,previousZ:car.z};
            this.routes.set(car,route);
            return route;
        }
        // R4: primeiro corredor local fora da grade de 80. Não afeta
        // veículos de missão nem o tráfego das outras três cidades.
        if(this.city?.preset?.id==='chicago'&&!car.scriptedDrive &&
            typeof DriverChicagoGooseIslandStreet!=='undefined' &&
            DriverChicagoGooseIslandStreet.isOnSpine(car.x,car.z) &&
            Math.abs(Math.cos(car.heading))>=.65){
            const sign=Math.cos(car.heading)>=0?1:-1;
            const destination=sign>0?
                DriverChicagoGooseIslandStreet.NORTH_Z:
                DriverChicagoGooseIslandStreet.SOUTH_Z;
            route={
                axis:'z',sign,
                road:DriverChicagoGooseIslandStreet.AXIS_X,
                target:DriverChicagoGooseIslandStreet.lanePosition(sign,destination),
                isIslandSpine:true,reverseTimer:0,stuckSeconds:0,
                previousX:car.x,previousZ:car.z
            };
            this.routes.set(car,route);
            return route;
        }
        const headingX = Math.sin(car.heading);
        const headingZ = Math.cos(car.heading);
        const axis = Math.abs(headingX) > Math.abs(headingZ) ? 'x' : 'z';
        const sign = (axis === 'z' ? headingZ : headingX) >= 0 ? 1 : -1;
        const road = this.nearestGrid(axis === 'z' ? car.x : car.z);
        const along = axis === 'z' ? car.z : car.x;
        let next = sign > 0 ?
            (Math.floor(along / this.blockSize) + 1) * this.blockSize :
            (Math.ceil(along / this.blockSize) - 1) * this.blockSize;
        next = THREE.MathUtils.clamp(next, -this.roadLimit, this.roadLimit);
        if (next === along || Math.abs(next - along) < 4) {
            next = THREE.MathUtils.clamp(next + sign * this.blockSize,
                -this.roadLimit, this.roadLimit);
        }
        // Nunca atribuir uma rota inicial atravessando água ou paredes.
        // Na margem de um canal o veículo retorna ao cruzamento anterior
        // para escolher uma direção terrestre.
        const current=this.positionInLane(axis,sign,road,along);
        const goal=this.positionInLane(axis,sign,road,next);
        if(typeof DriverRoadGeometry!=='undefined' &&
            !DriverRoadGeometry.segmentDrivable(this.city,
                current.x,current.z,goal.x,goal.z)){
            next=this.nearestGrid(along);
        }
        route = {
            axis, sign, road,
            target: this.positionInLane(axis, sign, road, next),
            reverseTimer: 0, stuckSeconds: 0,
            previousX: car.x, previousZ: car.z
        };
        this.routes.set(car, route);
        return route;
    }

    chooseNext(car, route, playerPos, wanted) {
        // R8: curva de saída do eixo norte para a ponte oeste em z=240.
        // A transição acontece depois de descer todo o deck no sentido
        // contrário; nunca apontar uma diagonal através dos galpões.
        if(route.isNorthYardSouth &&
            this.city?.preset?.id==='chicago' &&
            typeof DriverChicagoGooseIslandNorthYard!=='undefined' &&
            DriverChicagoGooseIslandNorthYard.testSouthbound(this.city)){
            const destination=this.positionInLane('x',-1,240,-240);
            if(typeof DriverRoadGeometry!=='undefined' &&
                !DriverRoadGeometry.segmentDrivable(this.city,
                    car.x,car.z,destination.x,destination.z,1.65)){
                route.reverseTimer=.85;
                return;
            }
            route.axis='x';
            route.sign=-1;
            route.road=240;
            route.target=destination;
            route.isNorthYardSouth=false;
            route.southYardCompleted=true;
            route.reverseTimer=0;
            return;
        }
        // R6: a saída do norte usa o mesmo verificador de colisão.
        if(route.isNorthYard &&
            this.city?.preset?.id==='chicago' &&
            typeof DriverChicagoGooseIslandNorthYard!=='undefined' &&
            this.city?.chicagoGooseIslandNorthYard?.accessReady){
            const options=[
                this.positionInLane('x',1,320,-160),
                this.positionInLane('x',-1,320,-240)
            ];
            for(const candidate of options){
                if(typeof DriverRoadGeometry!=='undefined' &&
                    !DriverRoadGeometry.segmentDrivable(this.city,
                        car.x,car.z,candidate.x,candidate.z,1.55))
                    continue;
                route.axis='x';
                route.sign=candidate.x>car.x?1:-1;
                route.road=320;
                route.target=candidate;
                route.isNorthYard=false;
                route.northYardCompleted=true;
                route.reverseTimer=0;
                return;
            }
            route.reverseTimer=.85;
            return;
        }
        // R5: visitante que chega da avenida oeste deve seguir pela
        // ponte até a entrada da ilha, sem depender da escolha aleatória
        // da grade de 80. Restringir aos visitantes, não às missões.
        if(car.gooseIslandVisitor && !car.scriptedDrive &&
           !route.islandVisitComplete && !route.isIslandSpine &&
           route.axis==='x' && route.sign===1 &&
           Math.abs(route.target.x+240)<9 &&
           Math.abs(route.target.z-156)<9 &&
           this.city?.chicagoGooseIslandStreet?.accessReady &&
           typeof DriverRoadGeometry!=='undefined' &&
           DriverRoadGeometry.segmentDrivable(this.city,
               car.x,car.z,-160,156,1.55)){
            route.target={x:-160,z:156};
            route.road=160;
            route.islandApproach=true;
            return;
        }
        // Saída do ramal R4 para as avenidas leste-oeste existentes
        // em z=160/240. Reutiliza as pontes certificadas da R2.
        if(route.isIslandSpine &&
            this.city?.preset?.id==='chicago' &&
            typeof DriverChicagoGooseIslandStreet!=='undefined'){
            // A entrada exige uma conversão real para o norte. Primeiro
            // completar a curva até z≈185; só depois mirar o cruzamento
            // norte. Do contrário uma diagonal cortaria os galpões.
            if(route.islandPhase==='entry'){
                // R47: não direcionar o carro através de galpões ou canais
                // quando o ponto intermediário ainda não é alcançável.
                // A navegação normal reavalia a curva no próximo ciclo.
                const next=DriverChicagoGooseIslandStreet.lanePosition(
                    route.sign,DriverChicagoGooseIslandStreet.NORTH_Z);
                if(typeof DriverRoadGeometry==='undefined' ||
                   !DriverRoadGeometry.segmentDrivable(this.city,
                       car.x,car.z,next.x,next.z,1.55)){
                    route.reverseTimer=.85;
                    return;
                }
                route.target=next;
                route.islandPhase='traverse';
                route.reverseTimer=0;
                return;
            }
            const z=route.sign>0?
                DriverChicagoGooseIslandStreet.NORTH_Z:
                DriverChicagoGooseIslandStreet.SOUTH_Z;
            // O corredor norte auditado sai a leste, em z=236.
            const northExit=route.sign>0 && this.city.chicagoGooseIslandStreet?.accessReady;
            const preferred=northExit?1:playerPos&&wanted?
                (playerPos.x>DriverChicagoGooseIslandStreet.AXIS_X?1:-1):
                (Math.random()<.5?1:-1);
            for(const sign of [preferred,-preferred]){
                const endpoint=sign>0?-160:-240;
                const target=this.positionInLane('x',sign,z,endpoint);
                if(typeof DriverRoadGeometry!=='undefined' &&
                    !DriverRoadGeometry.segmentDrivable(this.city,
                        car.x,car.z,target.x,target.z,1.55))continue;
                route.axis='x';route.sign=sign;route.road=z;
                route.target=target;route.isIslandSpine=false;
                route.islandPhase='complete';
                if(car.gooseIslandVisitor)route.islandVisitComplete=true;
                route.reverseTimer=0;
                return;
            }
            route.reverseTimer=.8;
            return;
        }
        const crossX = this.nearestGrid(route.target.x);
        const crossZ = this.nearestGrid(route.target.z);
        const possible = [];
        for (const axis of ['x', 'z']) {
            for (const sign of [-1, 1]) {
                const nextX = crossX + (axis === 'x' ? sign * this.blockSize : 0);
                const nextZ = crossZ + (axis === 'z' ? sign * this.blockSize : 0);
                if (Math.abs(nextX) > this.roadLimit || Math.abs(nextZ) > this.roadLimit) continue;
                if (this.city.isPointBlocked(nextX, nextZ, 2)) continue;
                // O destino livre não garante a passagem: há canais entre
                // cruzamentos. Validar faixas no corredor inteiro.
                if(typeof DriverRoadGeometry!=='undefined' &&
                    !DriverRoadGeometry.laneSegment(this.city,
                        axis,sign,crossX,crossZ,nextX,nextZ,
                        this.laneOffset))continue;
                const backwards = axis === route.axis && sign === -route.sign;
                const straight = axis === route.axis && sign === route.sign;
                const lane = this.positionInLane(axis, sign,
                    axis === 'z' ? crossX : crossZ, axis === 'z' ? nextZ : nextX);
                possible.push({ axis, sign, lane, straight, backwards });
            }
        }
        if (!possible.length) {
            // Evita fallback apontando para água/obstáculo invisível.
            // Segure no cruzamento, depois a rotina de encalhe poderá ré.
            route.target=this.positionInLane(route.axis,route.sign,route.road,
                route.axis==='z'?crossZ:crossX);
            route.reverseTimer=0.85;
            return;
        }

        let selected;
        const intercept = wanted && playerPos ?
            PolicePursuitTactics.targetFor(car, playerPos, 90) : playerPos;
        const routeGoal = wanted && PolicePursuitTactics.targetIsSafe(this.city, intercept) ?
            intercept : playerPos;
        if (routeGoal && (wanted || car.isTarget)) {
            const ranked = possible.map(item => {
                const d = Math.abs(item.lane.x - routeGoal.x) + Math.abs(item.lane.z - routeGoal.z);
                return { item, score: car.isTarget ? -d : d };
            }).sort((a, b) => a.score - b.score);
            selected = ranked[0].item;
        } else {
            const candidates = possible.filter(p => !p.backwards);
            const pool = candidates.length ? candidates : possible;
            const straight = pool.find(p => p.straight);
            selected = straight && Math.random() < 0.68 ?
                straight : pool[Math.floor(Math.random() * pool.length)];
        }
        route.axis = selected.axis;
        route.sign = selected.sign;
        route.road = selected.axis === 'z' ? crossX : crossZ;
        route.target = selected.lane;
    }

    unobstructed(car, target) {
        // O teto do Lower Wacker interrompe rastreamento de policiais externos.
        if(typeof DriverChicagoLowerWacker!=='undefined' &&
            DriverChicagoLowerWacker.blocksPoliceSight(this.city,car,target))
            return false;
        // Predição curta ao invés de atravessar prédios em perseguição direta.
        const dx = target.x - car.x;
        const dz = target.z - car.z;
        const distance = Math.hypot(dx, dz);
        if (distance > 75 || distance < 0.01) return false;
        // Obstáculos e rio devem interromper a perseguição direta.
        // Amostragem curta com retorno antecipado (sem raycast WebGL).
        const samples=Math.max(2,Math.ceil(distance/6));
        for(let i=1;i<samples;i++){
            const p=i/samples,x=car.x+dx*p,z=car.z+dz*p;
            if(this.city.isPointBlocked(x,z,2) ||
                this.city.isWaterAt?.(x,z))return false;
        }
        return true;
    }

    pursuitInformation(car, dt, playerPos, felony) {
        if (!playerPos) return null;
        let memory=this.policeMemory.get(car);
        if (!memory) {
            memory={lastKnown:null,remaining:0,radioCooldown:0,visible:false};
            this.policeMemory.set(car,memory);
        }
        memory.radioCooldown=Math.max(0,memory.radioCooldown-dt);
        const visible=this.unobstructed(car,playerPos);
        memory.visible=visible;
        if (visible) {
            memory.lastKnown={
                x:playerPos.x,z:playerPos.z,heading:playerPos.heading||0,
                speed:playerPos.speed||0
            };
            memory.remaining=7;
        } else {
            memory.remaining=Math.max(0,memory.remaining-dt);
            // Informação de rádio esporádica e imprecisa quando está distante;
            // sem linha de visão a IA não recebe a localização exata contínua.
            if (memory.remaining<=0 && memory.radioCooldown<=0 && felony>=35) {
                memory.lastKnown={
                    x:this.nearestGrid(playerPos.x),
                    z:this.nearestGrid(playerPos.z),
                    heading:0,speed:0
                };
                memory.remaining=5;
                memory.radioCooldown=10;
            }
        }
        return memory.remaining>0 ? memory.lastKnown : null;
    }

    /**
     * Obstáculo "morto" para civis: acidente (dano ≥ 60), carro de missão
     * parado, rebocado ou abandonado pelo jogador. Fila de semáforo e
     * carros esperando o trânsito NÃO contam (civis continuam esperando).
     */
    static deadObstacle(v){
        return !!v && (v.missionParked || (v.damage||0)>=60 || v._cp07Towed ||
            v._abandonedR91===true);
    }
    slowBlockerAhead(car, vehicles, range=14, filter=null) {
        const fx=Math.sin(car.heading), fz=Math.cos(car.heading);
        let nearest=null;
        for (const other of vehicles || []) {
            if (other===car || Math.abs((other.y||0)-(car.y||0))>3.2) continue;
            const dx=other.x-car.x, dz=other.z-car.z;
            const forward=dx*fx+dz*fz, side=Math.abs(dx*fz-dz*fx);
            if (forward>0 && forward<range && side<3.5){
                nearest=other;range=forward;
            }
        }
        return nearest && Math.abs(nearest.speed||0)<2 &&
            (!filter || filter(nearest)) ? nearest : null;
    }
    overtakeTarget(car, vehicles, dt, filter=null) {
        const st=car._ovt||(car._ovt={blocked:0,time:0,side:0});
        // Direção travada no início da manobra: o alvo segue uma reta fixa
        // no mundo (calcular pelo heading atual fazia o carro andar em círculo).
        const axis=st.time>0&&st.dir?st.dir:{fx:Math.sin(car.heading),fz:Math.cos(car.heading)};
        const fx=axis.fx, fz=axis.fz, lx=fz, lz=-fx;   // vetor lateral
        if (st.time>0) {
            st.time=Math.max(0,st.time-Math.max(0,dt||0));
            const along=(car.x-st.ox)*fx+(car.z-st.oz)*fz;
            if (filter && (along>=st.clearAfter || !vehicles.includes(st.ignore))) {
                st.time=0;
                return null;
            }
            const base=Math.max(0,along)+(filter?7:12);
            return {x:st.ox+fx*base+lx*st.side*4.5, z:st.oz+fz*base+lz*st.side*4.5};
        }
        const blocker=this.slowBlockerAhead(car,vehicles,filter?22:14,filter);
        if(st.candidate!==blocker){st.blocked=0;st.candidate=blocker;}
        st.blocked=blocker?st.blocked+Math.max(0,dt||0):0;
        if (st.blocked<(filter ? .45 : 1.2)) return null;
        const distance=(blocker.x-car.x)*fx+(blocker.z-car.z)*fz;
        const lead=filter?7:12;
        const samples=filter?[3,6,9,12,distance,distance+4,distance+9]:[4,9,14];
        // Tenta primeiro o lado do eixo da rua (contramão), não o meio-fio.
        const roadX=Math.round(car.x/80)*80,roadZ=Math.round(car.z/80)*80;
        const alongZ=Math.abs(fz)>=Math.abs(fx);
        const toAxis=alongZ?(roadX-car.x)*lx:(roadZ-car.z)*lz;
        const order=toAxis>=0?[1,-1]:[-1,1];
        for (const side of order) {
            let clear=true;
            for (const ahead of samples) {
                const offset=side*4.5*Math.min(1,filter?ahead/lead:1);
                const x=car.x+fx*ahead+lx*offset, z=car.z+fz*ahead+lz*offset;
                if (this.city.isWaterAt?.(x,z) || this.city.isPointBlocked?.(x,z,filter?1.55:1.3,car.y||0) ||
                    (vehicles||[]).some(v=>v!==car&&v!==blocker&&Math.abs((v.y||0)-(car.y||0))<=3.2&&Math.hypot(v.x-x,v.z-z)<4)) {
                    clear=false;break;
                }
            }
            if (clear) {
                // A civilian starts from a stop and can yield during the pass.
                // Keep its lane offset until it clears the wreck or times out.
                st.side=side;st.time=filter?7:3;st.blocked=0;
                st.clearAfter=filter?distance+9:0;
                st.dir={fx,fz};st.ox=car.x;st.oz=car.z;st.ignore=blocker;
                st.count=(st.count||0)+1;
                return {x:car.x+fx*lead+lx*side*4.5, z:car.z+fz*lead+lz*side*4.5};
            }
        }
        return null;
    }

    barrierAhead(car) {
        const fx=Math.sin(car.heading), fz=Math.cos(car.heading);
        let nearest=Infinity;
        for (const barrier of this.policeRoadblocks || []) {
            if (!barrier || barrier.smashed || (barrier.arming || 0)>0) continue;
            const dx=barrier.x-car.x,dz=barrier.z-car.z;
            const forward=dx*fx+dz*fz;
            const side=Math.abs(dx*fz-dz*fx);
            if (forward>0 && forward<44 && side<4.1) {
                nearest=Math.min(nearest,forward);
            }
        }
        return nearest;
    }

    vehicleAhead(car, vehicles, ignore=null) {
        const dirX = Math.sin(car.heading), dirZ = Math.cos(car.heading);
        let nearest=Infinity;
        for (const other of vehicles) {
            if (other === car || other === ignore ||
                Math.abs((other.y||0)-(car.y||0))>3.2) continue;
            const dx = other.x - car.x, dz = other.z - car.z;
            const forward = dx * dirX + dz * dirZ;
            const side = Math.abs(dx * dirZ - dz * dirX);
            const gap = car.bodyStyle === 'bus' || car.bodyStyle === 'truck' ? 9 : 7;
            if (forward > 0 && forward < 18 + Math.abs(car.speed) * 0.3 && side < gap * 0.5) {
                nearest=Math.min(nearest,forward);
            }
        }
        return nearest;
    }

    // R10: semáforos reais apenas nos cruzamentos da grade. O destino
    // de uma curva industrial PS1 aproximada pode estar no meio da via:
    // tratá-lo como semáforo causava parada em ponto sem sinalização.
    // Civis comuns, perseguições e veículos de missão não mudam.
    signalApplies(car,route,scripted=false) {
        if(scripted || this.city?.preset?.id!=='chicago')return true;
        const local=car?.gooseIslandRoute ||
            car?.gooseIslandVisitor ||
            car?.gooseIslandNorthYard ||
            car?.gooseIslandSouthbound;
        if(!local)return true;
        const target=route?.target;
        if(!Number.isFinite(target?.x)||!Number.isFinite(target?.z))
            return false;
        return Math.abs(target.x-this.nearestGrid(target.x))<=6 &&
            Math.abs(target.z-this.nearestGrid(target.z))<=6;
    }

    getInput(car, dt, vehicles, playerPos, felony) {
        // Chicago's source-adapted blocks are not aligned with the legacy
        // 80m grid. Only our two civilian circuit cars use this AI branch.
        // Police, player, missions, Goose Island and other cities stay on
        // the existing routes and controls.
        if(!car.scriptedDrive && !car.isPolice && !car.isTarget &&
            !car.isMafia && !car.isSecret &&
            typeof DriverChicagoNeighborhoodTraffic!=='undefined'){
            const local=DriverChicagoNeighborhoodTraffic.getInput(
                this.city,car,vehicles);
            if(local)return local;
        }
        // R49: ordinary Chicago civilian cars may travel between legacy
        // arterials and the newly connected side streets. The old route
        // remains a safe fallback when a goal is temporarily inaccessible.
        if(!car.scriptedDrive && !car.isPolice && !car.isTarget &&
           !car.isMafia && !car.isSecret &&
           typeof DriverChicagoMixedTrafficR49!=='undefined'){
            const roaming=DriverChicagoMixedTrafficR49.getInput(
                this.city,car,vehicles,dt,this.policeRoadblocks);
            if(roaming)return roaming;
        }
        const route = this.getRoute(car);
        const scripted = car.scriptedDrive || null;
        // Aberturas cinematográficas: o suspeito aguarda Tanner entrar
        // no carro, mas não altera o relógio das rotas preexistentes.
        if(scripted && scripted.waitSeconds>0){
            scripted.waitSeconds=Math.max(0,scripted.waitSeconds-
                Math.min(0.05,Math.max(0,dt)));
            return {
                up:false,down:car.speed>1,left:false,right:false,
                handbrake:false,sprint:false
            };
        }
        const waypoint = scripted ?
            DriverTailingDropMission.advanceRoute(car) : null;
        // Missões seguem o waypoint original, mas o volante recebe
        // uma sub-rota segura (pontes, cruzamentos e caixas AABB).
        const missionRoute=scripted && waypoint &&
            this.city?.preset?.id==='chicago' &&
            typeof DriverPursuitNavigation!=='undefined'?
            DriverPursuitNavigation.follow(
                this.city,car,waypoint,route,dt):null;
        // CP09/R90: o nível de procurado define quais viaturas respondem.
        const wanted = car.isPolice && felony > 25 &&
            (typeof DriverPoliceDispatch==='undefined' ||
                DriverPoliceDispatch.responds(car,playerPos,felony));
        const hostile = !!car.isMafia;
        // Mafiosos seguem Tanner sem sirene nem depender de felony.
        const pursuing = wanted || hostile;
        const pursuitTarget = wanted ?
            this.pursuitInformation(car,dt,playerPos,felony) :
            (hostile && playerPos ? playerPos : null);
        // R57: only unscripted officers searching for the last-known
        // position use this graph safety state; mission routes and police
        // with direct visual contact preserve their previous behaviour.
        let policeGraphGuidance=null,policeGraphBlockedR57=false;
        // R5: entrada efetiva na malha local quando o visitante cruza
        // a cabeceira oeste. A checagem valida o segmento completo na
        // física, e nenhuma missão ou outra cidade é redirecionada.
        if(!scripted && !route.islandVisitComplete &&
           this.city?.preset?.id==='chicago' &&
           typeof DriverChicagoGooseIslandStreet!=='undefined' &&
           route.islandApproach){
            const entry=DriverChicagoGooseIslandStreet.planVisitorEntry(
                this.city,car);
            if(entry)Object.assign(route,entry);
        }
        const previousTarget = route.target;
        if (!scripted &&
            Math.hypot(car.x - previousTarget.x, car.z - previousTarget.z) < 10) {
            this.chooseNext(car, route,
                pursuing ? pursuitTarget : (car.isTarget ? playerPos : null),
                pursuing && !!pursuitTarget);
        }

        let target = scripted ?
            (missionRoute?
                (missionRoute.target || {x:car.x,z:car.z}):
                (waypoint || {x:car.x,z:car.z})) : route.target;
        const distanceToPlayer = playerPos ?
            Math.hypot(car.x - playerPos.x, car.z - playerPos.z) : Infinity;
        let maneuver=null;
        if(hostile && pursuitTarget && this.unobstructed(car,pursuitTarget)){
            // A máfia tenta aproximar-se do carro, mas usa a rua nas esquinas.
            target=pursuitTarget;
        }
        if (wanted && pursuitTarget) {
            // Somente policiais que enxergam Tanner tentam fechar a trajetória.
            // Caso haja edifício ou obstáculo no trajeto, permanecem nas ruas.
            const seen = !!this.policeMemory.get(car)?.visible;
            const candidate = PolicePursuitTactics.maneuverFor(
                car,pursuitTarget,felony,this.city,seen
            );
            if (candidate && this.unobstructed(car,candidate)) {
                maneuver=candidate;
                target=candidate;
            }
            const formation = PolicePursuitTactics.targetFor(car,pursuitTarget,felony);
            if (!maneuver) {
                if (PolicePursuitTactics.targetIsSafe(this.city,formation) &&
                    this.unobstructed(car,formation)) {
                    target = formation;
                } else if (this.unobstructed(car,pursuitTarget)) {
                    target = pursuitTarget;
                }
            }
        }

        if(wanted && pursuitTarget &&
            this.city?.preset?.id==='chicago' &&
            !this.policeMemory.get(car)?.visible &&
            typeof DriverPursuitNavigation!=='undefined'){
            // Sem enxergar Tanner, a viatura vai até o último cruzamento
            // conhecido pela rede de ruas, sem atravessar rio ou prédio.
            const destination={
                x:this.nearestGrid(pursuitTarget.x),
                z:this.nearestGrid(pursuitTarget.z)
            };
            route.policeNavHolder=route.policeNavHolder||{};
            // R49: use secondary intersections during search only, never
            // overwrite scripted missions or direct line-of-sight maneuvers.
            const mixed=this.city?.chicagoConnectorsR48?.ready &&
                typeof DriverChicagoMixedNavigationR49!=='undefined'?
                DriverChicagoMixedNavigationR49.follow(
                    this.city,car,pursuitTarget,route.policeNavHolder,dt):null;
            // A known, built mixed road must not silently fall back to
            // the 80m grid when a canal/bridge makes it unreachable.
            // Fall back to legacy pursuit only where mixed navigation
            // isn't installed (other cities or unbuilt environments).
            const policePath=mixed||DriverPursuitNavigation.follow(
                this.city,car,destination,route.policeNavHolder,dt);
            if(policePath.target&&!policePath.blocked){
                target=policePath.target;
                if(mixed)policeGraphGuidance=mixed;
            }else if(mixed){
                policeGraphBlockedR57=true;
                target={x:car.x,z:car.z};
            }
        }

        // R90/CP09: ultrapassagem do piloto de racha preso atrás de um
        // veículo parado. Desvia para a lateral livre por 3 s e volta à rota.
        if(car._cp07Rival){
            const ovt=this.overtakeTarget(car,vehicles,dt);
            if(ovt)target=ovt;
        }else if(!scripted&&!car.isPolice&&!car.isTarget&&!car.isMafia&&!car.isSecret){
            // CP09/R91: civis contornam acidentes e carros abandonados.
            const ovt=this.overtakeTarget(car,vehicles,dt,DriverTrafficAI.deadObstacle);
            if(ovt)target=ovt;
        }
        const desiredHeading = Math.atan2(target.x - car.x, target.z - car.z);
        const angle = Math.atan2(
            Math.sin(desiredHeading - car.heading),
            Math.cos(desiredHeading - car.heading)
        );
        const turn = Math.abs(angle);
        const input = {
            up: false, down: false, left: angle < -0.10,
            right: angle > 0.10, handbrake: false, sprint: false
        };

        let maxSpeed = hostile ? 38 : wanted ? 40 : car.isTarget ? 34 :
            (car.bodyStyle === 'bus' || car.bodyStyle === 'truck' ? 17 : 23);
        // Deck R6: reduzir velocidade só para o caminhão do pátio.
        if(car.gooseIslandNorthYard &&
            this.city?.preset?.id==='chicago' &&
            (route.isNorthYard || !route.northYardCompleted))
            maxSpeed=Math.min(maxSpeed,12);
        if(car.gooseIslandSouthbound &&
            this.city?.preset?.id==='chicago' &&
            route.isNorthYardSouth)
            maxSpeed=Math.min(maxSpeed,12);
        // R11: frear antes da curva real, e não somente depois que o
        // waypoint virou. Não altera volante ou física de outros carros.
        const localTurn=typeof DriverChicagoLocalTurnControl!=='undefined' &&
            DriverChicagoLocalTurnControl.speedLimit(this.city,car,route);
        if(localTurn){
            maxSpeed=Math.min(maxSpeed,localTurn.speed);
            route.localTurnAssist=localTurn.reason;
            route.localTurnSpeed=localTurn.speed;
        }else{
            route.localTurnAssist=null;
            route.localTurnSpeed=null;
        }
        if (maneuver) maxSpeed=Math.min(maxSpeed,maneuver.speedLimit);
        // R57: 40-unit/s police search previously cut 17m side-road
        // corners and struck R52 shop colliders. These limits apply
        // ONLY to lost-sight, graph-routed, non-scripted officers.
        let policeCornerBrakeR57=false;
        // R57: limit the extra corner braking to the compact R52
        // Goose East streets. A global police speed cap caused new
        // wall contacts in other districts during differential replay.
        if(wanted&&!scripted&&policeGraphGuidance&&
           this.city.chicagoGooseEastR52?.ready &&
           car.x>=-142&&car.x<=-22&&car.z>=150&&car.z<=310){
            const distance=policeGraphGuidance.cornerDistance??Infinity;
            policeCornerBrakeR57=(
                (policeGraphGuidance.cornerAngle||0)>.55&&distance<45
            )||turn>.42;
            if(policeCornerBrakeR57){
                const cornerLimit=distance<14?3.8:distance<28?6.2:12;
                maxSpeed=Math.min(maxSpeed,cornerLimit);
                if(turn>.42)maxSpeed=Math.min(maxSpeed,5.2);
            }
        }
        if(policeGraphBlockedR57)maxSpeed=0;
        if (scripted) maxSpeed=scripted.done||missionRoute?.blocked?0:
            Math.min(maxSpeed,scripted.maxSpeed||23);
        car.policeManeuver = maneuver ? maneuver.mode : null;
        // A velocidade recomendada cai progressivamente quando a curva
        // aproxima de 90 graus; viaturas não fazem curvas a 140 km/h.
        if (turn > 0.24) {
            maxSpeed = Math.min(maxSpeed, Math.max(8, 31 / (1 + turn * 1.7)));
        }
        // Desaceleração preventiva nas interseções urbanas.
        const toJunction = scripted && waypoint ?
            Math.hypot(car.x-waypoint.x,car.z-waypoint.z) :
            Math.hypot(car.x - route.target.x, car.z - route.target.z);
        if (toJunction < 28 && Math.abs(car.speed) > 19) {
            maxSpeed = Math.min(maxSpeed, 19);
        }

        const distanceToIntersection = scripted ? toJunction :
            Math.hypot(car.x-route.target.x,car.z-route.target.z);
        const junctionAxis=scripted && waypoint ?
            (Math.abs(waypoint.x-car.x)>Math.abs(waypoint.z-car.z)?'x':'z') :
            route.axis;
        // R90: piloto de racha (corrida de rua) fura o vermelho como a
        // polícia em perseguição; ainda para para carros e bloqueios.
        const stopForRed=!pursuing && !car._cp07Rival && (!car.isTarget || !!scripted) &&
            (!scripted || !scripted.done) &&
            distanceToIntersection<28 && distanceToIntersection>7 &&
            this.signalApplies(car,route,!!scripted) &&
            !this.city.isTrafficGreen(junctionAxis);
        // Durante a ultrapassagem o obstáculo contornado não manda parar
        // (os demais veículos continuam valendo); velocidade limitada.
        const overtaking = car._ovt?.time>0 ? car._ovt.ignore : null;
        const distanceAhead = this.vehicleAhead(car, vehicles, overtaking);
        if (overtaking) maxSpeed = Math.min(maxSpeed, 9);
        const stopForCar = distanceAhead < 8 + Math.max(0, car.speed) * 0.33;
        const slowForCar = distanceAhead < 14 + Math.max(0, car.speed) * 0.45;
        if (slowForCar) maxSpeed = Math.min(maxSpeed, 7);
        // Civis e polícia reduzem e param antes de cavaletes intactos.
        // Não atravessam o bloqueio invisivelmente enquanto Tanner o enfrenta.
        const barrierDistance = this.barrierAhead(car);
        if (barrierDistance < 38) {
            maxSpeed = Math.min(maxSpeed, barrierDistance < 17 ? 0 : 10);
        }
        // Civis cedem passagem quando há alguém efetivamente na
        // faixa. Perseguições de missão/polícia mantêm seus controles.
        if(!pursuing&&!scripted &&
            typeof DriverPedestrianSidewalks!=='undefined'){
            const pedDistance=DriverPedestrianSidewalks.approachingCrossing(
                car,this.city.activePedestrianCrossings||[],23);
            if(pedDistance<22){
                maxSpeed=Math.min(maxSpeed,pedDistance<10?0:
                    Math.max(5,(pedDistance-9)*.65));
            }
        }
        if (stopForRed || stopForCar) maxSpeed = 0;
        if(policeGraphBlockedR57)route.reverseTimer=0;
        if(wanted&&!scripted){
            car.chicagoPoliceSearchStatusR57={
                active:!!policeGraphGuidance||policeGraphBlockedR57,
                blocked:policeGraphBlockedR57,
                cornerBrake:policeCornerBrakeR57,
                waiting:policeGraphBlockedR57?'route':stopForCar?'traffic':null,
                speedLimit:maxSpeed
            };
        }

        // Saída de encalhe após colisão, sem teleportes pela cidade.
        const moved = Math.hypot(car.x - route.previousX, car.z - route.previousZ);
        route.previousX = car.x;
        route.previousZ = car.z;
        if (maxSpeed > 0 && moved < 0.04 && Math.abs(car.speed) < 1.6) {
            route.stuckSeconds += dt;
        } else {
            route.stuckSeconds = 0;
        }
        if(route.stuckSeconds>(scripted?1.75:2.2)){
            // Mesmo os suspeitos de missões podem dar ré e tentar
            // outro percurso, sem teleportar ou avançar waypoint.
            route.reverseTimer=scripted?.65:.85;
            route.stuckSeconds=0;
            if(scripted)route.missionNavigation=null;
        }
        if (route.reverseTimer > 0) {
            route.reverseTimer -= dt;
            input.up = false;
            input.down = true;
            input.handbrake = false;
            // Virar o volante no sentido oposto durante a ré.
            input.left=angle>=0;
            input.right=!input.left;
        } else if (car.speed > maxSpeed + 1.5) {
            input.down = true;
        } else if (maxSpeed > 0 && car.speed < maxSpeed) {
            input.up = true;
        } else if (maxSpeed === 0 && car.speed > 0.5) {
            input.down = true;
        }
        car.sirenActive = wanted && !hostile;
        car.policeLineOfSight = wanted &&
            !!this.policeMemory.get(car)?.visible;
        return input;
    }
}
