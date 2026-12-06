/**
 * Driver 2 — entrada e saída cinematográfica de carros e motos.
 * A física só troca de estado após a animação; nunca teleporta Tanner
 * enquanto o jogador ainda controla o veículo.
 */
class DriverVehicleMount {
    static clamp(t){return Math.max(0,Math.min(1,t));}
    static ease(t){t=this.clamp(t);return t*t*(3-2*t);}
    static lerp(a,b,t){return a+(b-a)*this.ease(t);}
    static heading(from,to,t){
        // Menor caminho: não girar quase 360 graus ao cruzar ±PI.
        const delta=Math.atan2(Math.sin(to-from),Math.cos(to-from));
        return from+delta*this.ease(t);
    }
    static ridingSeat(vehicle){
        // O mesmo ponto local usado pelo TannerController ao sentar.
        // Evita trocar instantaneamente do chão para um ponto aproximado.
        if(typeof THREE!=='undefined' && THREE.Vector3 &&
            vehicle?.chassisTilt?.localToWorld){
            vehicle.chassisTilt.updateWorldMatrix?.(true,false);
            const p=vehicle.chassisTilt.localToWorld(
                new THREE.Vector3(0,.22,-.30));
            if(Number.isFinite(p.x)&&Number.isFinite(p.y)&&
                Number.isFinite(p.z))
                return {x:p.x,y:p.y,z:p.z,heading:vehicle.heading};
        }
        const fallback=this.position(vehicle,1,0,-.30);
        fallback.y+=.22;
        return fallback;
    }
    static position(vehicle,side,distance,forward=0){
        const h=Number(vehicle.heading)||0;
        return {
            x:vehicle.x+Math.cos(h)*distance*side+Math.sin(h)*forward,
            z:vehicle.z-Math.sin(h)*distance*side+Math.cos(h)*forward,
            y:Number(vehicle.y)||0,
            heading:h
        };
    }
    static permitted(city,p){
        if(city?.isWaterAt?.(p.x,p.z))return false;
        if(city?.isPointBlocked?.(p.x,p.z,.55,p.y))return false;
        return true;
    }
    static chooseStandPoint(engine,vehicle,kind){
        const motorcycle=vehicle.bodyStyle==='motorcycle';
        const distance=motorcycle?1.65:2.40;
        const actor=engine.tanner?.group?.position;
        const h=Number(vehicle.heading)||0;
        const projection=actor?
            (actor.x-vehicle.x)*Math.cos(h)-(actor.z-vehicle.z)*Math.sin(h):0;
        const first=kind==='enter'?(projection>=0?1:-1):-1;
        // Procura também junto às partes dianteira/traseira do veículo.
        // Em vagas apertadas, limitar a busca ao meio da porta prendia o
        // jogador no carro, apesar de existir calçada desimpedida.
        for(const side of [first,-first]){
            for(const extra of [0,.55,1.1]){
                for(const forwardOffset of [0,-.85,.85,-1.75,1.75]){
                    const forward=(motorcycle?-.18:0)+forwardOffset;
                    const pt=this.position(vehicle,side,distance+extra,forward);
                    if(this.permitted(engine.city,pt))
                        return {...pt,side,forwardOffset};
                }
            }
        }
        return null;
    }
    static start(engine,vehicle,kind){
        if(!vehicle||!engine?.tanner||engine.vehicleMountTransition||
            engine.policeDoorTransition||!['enter','exit'].includes(kind))
            return false;
        const bike=vehicle.bodyStyle==='motorcycle';
        const stand=this.chooseStandPoint(engine,vehicle,kind);
        if(!stand)return false; // Não materializar Tanner dentro de paredes.
        // A moto conserva o Tanner real até o momento em que a
        // perna começa a passar por cima do banco (sem trocar de modelo).
        const source=engine.tanner.group.position;
        const from=kind==='enter'?
            {x:source.x,y:source.y,z:source.z,heading:engine.tanner.heading}:
            (bike?this.ridingSeat(vehicle):
                this.position(vehicle,stand.side,.28,.15));
        const near=this.position(vehicle,stand.side,bike?.68:1.18,
            (bike?-.32:.12)+(stand.forwardOffset||0)*.55);
        const seat=bike?this.ridingSeat(vehicle):
            this.position(vehicle,stand.side,.16,.12);
        vehicle.speed=0;
        vehicle.lateralVelocity=0;
        engine.vehicleMountTransition={
            vehicle,kind,bike,clock:0,progress:0,
            duration:bike?(kind==='enter'?1.55:1.35):
                (kind==='enter'?1.30:1.20),
            from,near,seat,stand,originalCar:engine.playerCar
        };
        if(typeof DriverVehicleDoorsR58!=='undefined')
            DriverVehicleDoorsR58.close(vehicle);
        if(kind==='enter')engine.tanner.setVisible(true);
        else {
            engine.tanner.setVisible(bike&&
                engine.tanner.motorcycleVehicle===vehicle);
            if(bike)engine.tanner.motorcycleExitBlend=1;
        }
        return true;
    }
    static setActor(engine,p,heading,style,kind,t,dt,side=-1,groundClamp=true){
        const person=engine.tanner;
        const ground=groundClamp?
            (engine.city?.getGroundHeightAt?.(p.x,p.z,p.y)??p.y):p.y;
        person.setPosition(p.x,Math.max(p.y,Number.isFinite(ground)?ground:p.y),
            p.z,heading);
        person.applyVehicleTransitionPose?.(style,kind,t,dt,side);
    }
    static move(a,b,t,raise=0){
        return {
            x:this.lerp(a.x,b.x,t),
            y:this.lerp(a.y,b.y,t)+raise,
            z:this.lerp(a.z,b.z,t)
        };
    }
    static badge(engine,text,driving){
        if(typeof document==='undefined')return;
        const badge=document.getElementById('player-state-badge');
        if(!badge)return;
        badge.textContent=text;
        badge.className=driving?
            'px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/40 font-bold':
            'px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 font-bold';
    }
    static finish(engine,s){
        engine.vehicleMountTransition=null;
        s.vehicle.mountPitch=0;s.vehicle.mountRoll=0;
        if(typeof DriverVehicleDoorsR58!=='undefined')
            DriverVehicleDoorsR58.close(s.vehicle);
        engine.tanner.resetVehicleTransitionPose?.();
        if(s.kind==='enter'){
            const changed=s.vehicle!==s.originalCar;
            engine.playerCar=s.vehicle;
            engine.mode='driving';
            engine.tanner.setVisible(false);
            if(s.bike){
                const mounted=engine.tanner.mountOnMotorcycle?.(s.vehicle);
                // Rider geometry is a fallback only while the real Tanner
                // GLB skeleton is unavailable (asynchronous model load).
                if(s.vehicle.motorcycleRider)
                    s.vehicle.motorcycleRider.visible=!mounted;
            }
            if(changed&&!engine.isPoliceNearPlayer?.(45))
                engine.felony=Math.max(0,(engine.felony||0)-65);
            else if(s.vehicle.isPolice)
                engine.felony=Math.min(100,(engine.felony||0)+35);
            this.badge(engine,s.bike?'NA MOTO':
                s.vehicle.isSecret?'CARRO SECRETO!':'NO VOLANTE (V8)',true);
        }else{
            if(s.bike){
                engine.tanner.pendingMotorcycleVehicle=null;
                if(s.vehicle.motorcycleRider)
                    s.vehicle.motorcycleRider.visible=false;
            }
            engine.mode='on_foot';
            const ground=engine.city?.getGroundHeightAt?.(
                s.stand.x,s.stand.z,s.stand.y);
            engine.tanner.setPosition(s.stand.x,
                Number.isFinite(ground)?ground:s.stand.y,
                s.stand.z,s.vehicle.heading);
            engine.tanner.setVisible(true);
            this.badge(engine,'TANNER (A PÉ)',false);
        }
    }
    /** R92: peso do corpo na suspensão + sons de porta (todos os veículos). */
    static sway(engine,s,t){
        const v=s.vehicle,side=s.stand.side;
        const big=v.bodyStyle==='bus'||v.bodyStyle==='truck'?1.5:1;
        const bike=s.bike?.6:1;
        let w;
        if(s.kind==='enter'){
            // Afunda quando o peso entra no banco e assenta com um repique leve.
            const f=this.clamp((t-.38)/.5);
            w=this.ease(f)*(1+.35*Math.sin(Math.PI*2*f)*(1-f));
        }else{
            // Ao sair, o banco "sobe" aliviado e a carroceria volta oscilando.
            const f=this.clamp((t-.16)/.6);
            w=(1-this.ease(f))*(1+.4*Math.cos(Math.PI*3*f)*f);
        }
        v.mountRoll=-side*.028*big*bike*w;
        v.mountPitch=.012*big*bike*w;
        if(v.chassisTilt){
            v.chassisTilt.rotation.x=(v.pitchAngle||0)+v.mountPitch;
            v.chassisTilt.rotation.z=(v.rollAngle||0)+v.mountRoll;
        }
        // Som de porta: abre no início, bate ao fechar.
        if(!s.bike&&engine.audio?.playDoor){
            if(!s.soundOpen&&t>=.04){s.soundOpen=true;engine.audio.playDoor(false)}
            if(!s.soundClose&&t>=.90){s.soundClose=true;engine.audio.playDoor(true)}
        }
    }
    static update(engine,dt){
        const s=engine.vehicleMountTransition;
        if(!s)return false;
        // Keep the cinematic duration close to wall time on weak GPUs.
        // A 250ms maximum prevents instant completion after tab suspension
        // without stretching a 1.2s exit into many seconds at low FPS.
        s.clock=Math.min(s.duration,s.clock+
            Math.max(0,Math.min(.25,Number(dt)||0)));
        const t=this.clamp(s.clock/s.duration);
        s.progress=t;
        const style=s.bike?'motorcycle':'car';
        if(!s.bike&&typeof DriverVehicleDoorsR58!=='undefined')
            DriverVehicleDoorsR58.transition(s.vehicle,s.stand.side,s.kind,t);
        this.sway(engine,s,t);
        if(s.kind==='enter'){
            if(t<.30){
                const p=this.move(s.from,s.near,t/.30);
                this.setActor(engine,p,
                    this.heading(s.from.heading,s.vehicle.heading,t/.30),
                    style,'enter',t,dt,s.stand.side);
            }else if(t<.83){
                const f=(t-.30)/.53;
                // Joelho sobre o banco da moto; cabeça e tronco acompanham.
                const lift=s.bike?.35*Math.sin(Math.PI*f):-.12*Math.sin(Math.PI*f);
                const p=this.move(s.near,s.seat,f,lift);
                this.setActor(engine,p,s.vehicle.heading,style,'enter',t,dt,
                    s.stand.side,!s.bike);
            }
            if(t>=.83){
                // Hold the bike's hands and hips at the saddle throughout
                // the final frames, including asynchronous GLB fallback.
                // In a car, Tanner disappears only after crossing the
                // doorway, not while the door is still fully open.
                if(s.bike||t<.94)
                    this.setActor(engine,s.seat,s.vehicle.heading,
                        style,'enter',t,dt,s.stand.side,false);
                else engine.tanner.setVisible(false);
            }
        }else{
            // During dismount, replace the fallback rider with Tanner
            // exactly when the seat-to-ground animation becomes visible.
            if(s.bike&&t>=.16&&s.vehicle.motorcycleRider)
                s.vehicle.motorcycleRider.visible=false;
            // Suaviza a liberação das mãos/pés sem atravessar o banco.
            if(s.bike&&t<.16&&
                engine.tanner.motorcycleVehicle===s.vehicle)
                engine.tanner.motorcycleExitBlend=1-this.ease(t/.16);
            if(t>=.16&&s.bike&&
                engine.tanner.motorcycleVehicle===s.vehicle)
                engine.tanner.detachFromMotorcycle?.();
            if(t>=.16)engine.tanner.setVisible(true);
            if(t>=.16&&t<.77){
                const f=(t-.16)/.61;
                const lift=s.bike?.28*Math.sin(Math.PI*f):-.10*Math.sin(Math.PI*f);
                const p=this.move(s.seat,s.near,f,lift);
                this.setActor(engine,p,s.vehicle.heading,style,'exit',t,dt,
                    s.stand.side,!s.bike);
            }else if(t>=.77){
                const p=this.move(s.near,s.stand,(t-.77)/.23);
                this.setActor(engine,p,s.vehicle.heading,style,'exit',t,dt,s.stand.side);
            }
        }
        if(t>=1)this.finish(engine,s);
        return true;
    }
}
