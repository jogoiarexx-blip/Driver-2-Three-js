/**
 * CP09 — Despacho policial por nível de procurado (R90).
 *
 * Estrelas (felony 0–100 → 0–5) controlam QUANTAS viaturas respondem:
 *   1★ só viaturas a até 110 m   2★ 200 m   3★ 320 m   4–5★ todas
 *   (4★ = felony ≥ 70 também ativa os bloqueios móveis existentes).
 * Uma viatura que entrou na perseguição continua engajada até o nível
 * voltar a 0 (redução gradual, sem "esquecer" no meio da fuga).
 *
 * Rádio entre viaturas: quando uma viatura engajada ENXERGA Tanner, as
 * demais engajadas recebem a posição (atraso de 1 s, validade de 4 s).
 * Sem linha de visão de ninguém, todas vão ao último ponto conhecido e a
 * busca por região já existente (R57) assume. Nenhuma viatura é criada
 * ou teletransportada.
 *
 * Civis abrem passagem: carro comum com viatura engajada de sirene
 * a até 32 m logo atrás reduz e encosta.
 */
class DriverPoliceDispatch {
    static RADIUS=[0,110,200,320,Infinity,Infinity];
    static stars(felony){
        const f=Number(felony);
        return Number.isFinite(f)&&f>0?Math.min(5,Math.ceil(f/20)):0;
    }
    /** A viatura responde a este nível? Mantém engajamento até zerar. */
    static responds(car,playerPos,felony){
        if(!car?.isPolice)return false;
        if(!(felony>25)){car._dispatchEngaged=false;return false;}
        if(car._dispatchEngaged)return true;
        if(!playerPos)return false;
        const r=this.RADIUS[this.stars(felony)];
        const d=Math.hypot(car.x-playerPos.x,car.z-playerPos.z);
        if(d<=r){car._dispatchEngaged=true;return true;}
        return false;
    }
    /**
     * Rádio: compartilha o avistamento entre viaturas engajadas.
     * memory: WeakMap da IA de trânsito (policeMemory).
     */
    static radio(state,vehicles,memory,playerPos,felony,dt){
        state.clock=(state.clock||0)+Math.max(0,Math.min(.25,dt||0));
        state.status=this.stars(felony)?'search':'clear';
        // Fim do procurado: desengaja todas (a IA só consulta responds()
        // enquanto felony > 25, então a limpeza acontece aqui).
        if(!(felony>25)){
            for(const v of vehicles||[])if(v?._dispatchEngaged)v._dispatchEngaged=false;
            return state;
        }
        if(!playerPos||!memory)return state;
        const cops=(vehicles||[]).filter(v=>v?.isPolice&&v._dispatchEngaged);
        const spotter=cops.find(v=>memory.get(v)?.visible);
        if(spotter){state.status='seen';state.lastSeenAt=state.clock;}
        if(!spotter||state.clock-(state.lastBroadcast??-9)<1)return state;
        state.lastBroadcast=state.clock;state.broadcasts=(state.broadcasts||0)+1;
        for(const c of cops){
            if(c===spotter)continue;
            const m=memory.get(c);
            if(!m||m.visible)continue;
            m.lastKnown={x:playerPos.x,z:playerPos.z,heading:playerPos.heading||0,
                speed:playerPos.speed||0};
            m.remaining=Math.max(m.remaining||0,4);
        }
        return state;
    }
    /** Civil deve encostar para a viatura passar? */
    static shouldYield(car,vehicles,felony){
        if(!car||car.isPolice||car.isTarget||car.isMafia||car.scriptedDrive||
            car.missionParked||!(felony>25))return false;
        const fx=Math.sin(car.heading),fz=Math.cos(car.heading);
        for(const v of vehicles||[]){
            if(!v?.isPolice||!v._dispatchEngaged)continue;
            const dx=v.x-car.x,dz=v.z-car.z;
            const forward=dx*fx+dz*fz,side=Math.abs(dx*fz-dz*fx);
            if(forward<0&&forward>-32&&side<5&&Math.abs(v.speed||0)>Math.abs(car.speed||0))
                return true;
        }
        return false;
    }
    static yieldControls(car,controls){
        return {...controls,up:false,down:Math.abs(car.speed||0)>5,handbrake:false};
    }
}
if(typeof window!=='undefined')window.DriverPoliceDispatch=DriverPoliceDispatch;
