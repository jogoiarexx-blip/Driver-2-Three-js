/**
 * R99 — Roubo de carro: ao entrar em um veículo civil que ainda está sob IA
 * (nunca dirigido pelo jogador), o motorista é puxado para fora, grita e foge a
 * pé por alguns segundos. Gera procurado moderado. Não altera save, campanha
 * nem economia; veículos de missão, polícia, secretos e de empresa ficam de fora.
 */
class DriverCarjackR99 {
    static FELONY=10;
    static FLEE_TIME=4.5;
    static LINES=['Ei! Meu carro!','Socorro, estão roubando meu carro!','Não! Leve o que quiser, mas não me machuque!','Ladrão!'];

    /** Pura: o veículo tem motorista civil de IA que pode ser expulso? */
    static eligible(car,game){
        if(!car||car===game?.playerCar||!car._civTrafficR99)return false;
        if(car._playerTouchedR99||car._abandonedR91)return false;
        if(car.isPolice||car.isSecret||car.isTarget||car.isMafia||car.isWrigleySecret||
           car.missionParked||car.scriptedDrive||car._cp07Rival||car._companyPlace||car.isTaxi)return false;
        if(car.bodyStyle==='motorcycle')return false;
        return true;
    }
    static hash(s){let h=2166136261;s=String(s);for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619);}return (h>>>0)/4294967295;}

    constructor(game){this.game=game;this.victims=[];this.count=0;}

    buildVictim(seed){
        const C=DriverCarjackR99;
        C.geo=C.geo||{body:new THREE.CylinderGeometry(.22,.26,.8,8),head:new THREE.SphereGeometry(.16,8,6)};
        const cols=[0x2563eb,0xdc2626,0x16a34a,0xf59e0b,0x7c3aed,0x0891b2];
        const col=cols[Math.floor(C.hash(seed)*cols.length)];
        const g=new THREE.Group();g.name='carjack-victim-r99';
        const body=new THREE.Mesh(C.geo.body,new THREE.MeshLambertMaterial({color:col}));body.position.y=.8;
        const head=new THREE.Mesh(C.geo.head,new THREE.MeshLambertMaterial({color:0xe0b08c}));head.position.y=1.38;
        g.add(body,head);g.userData.cc0SharedAsset=false;
        return g;
    }
    /** Chamado antes da animação de entrada; retorna true se houve roubo. */
    start(car){
        const g=this.game,C=DriverCarjackR99;
        if(!C.eligible(car,g))return false;
        car.speed=0;car._playerTouchedR99=true;
        this.count++;
        g.felony=Math.min(100,(g.felony||0)+C.FELONY);
        const h=Number(car.heading)||0;
        // Lado esquerdo do veículo (porta do motorista) e direção de fuga.
        const side={x:Math.cos(h),z:-Math.sin(h)};
        if(typeof THREE!=='undefined'&&g.scene){
            const m=this.buildVictim(car.name||this.count);
            m.position.set(car.x+side.x*1.5,car.y||0,car.z+side.z*1.5);
            g.scene.add(m);
            this.victims.push({m,t:0,dx:side.x,dz:side.z});
            if(this.victims.length>4)this.removeAt(0);
        }
        const line=C.LINES[this.count%C.LINES.length];
        g.pedVoicesR95?.caption?.(line,0);
        g.audio?.playHorn?.(true);
        return true;
    }
    removeAt(i){
        const v=this.victims[i];if(!v)return;
        v.m.parent?.remove(v.m);
        v.m.traverse?.(o=>{if(o.material)o.material.dispose?.();});
        this.victims.splice(i,1);
    }
    update(dt){
        const C=DriverCarjackR99;
        for(let i=this.victims.length-1;i>=0;i--){
            const v=this.victims[i];v.t+=dt;
            const run=Math.min(1,v.t/.4)*5.2;           // acelera até 5,2 m/s
            v.m.position.x+=v.dx*run*dt;v.m.position.z+=v.dz*run*dt;
            v.m.rotation.y=Math.atan2(v.dx,v.dz);
            v.m.position.y=Math.abs(Math.sin(v.t*14))*.08+(v.m.position.y>0?0:0);
            if(v.t>=C.FLEE_TIME)this.removeAt(i);
        }
    }
    dispose(){while(this.victims.length)this.removeAt(0);}
}
if(typeof window!=='undefined')window.DriverCarjackR99=DriverCarjackR99;
