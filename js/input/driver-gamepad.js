/**
 * R92 — suporte a controles (Gamepad API, mapeamento "standard").
 * Xbox / PlayStation / Switch Pro / genéricos que o navegador padroniza.
 *
 * Direção e aceleração analógicas via input.steerAxis/throttleAxis (usados
 * pelo veículo só quando existem); os botões digitais reaproveitam os
 * atalhos de teclado emitindo eventos KeyboardEvent, então mapa, painel K,
 * pausa e demais funções funcionam sem lógica duplicada.
 */
class DriverGamepad {
    static DEADZONE = 0.18;
    static BUTTONS = {
        0:'KeyJ',      // A / X: ativar missão/trabalho próximo
        1:'Space',     // B / O: freio de mão (segura)
        2:'ShiftLeft', // X / quadrado: burnout / correr (segura)
        3:'KeyE',      // Y / triângulo: entrar/sair do veículo
        6:'KeyB',      // LT / L2: sacar/guardar a arma (a pé)
        7:'KeyU',      // RT / R2: atirar (segura)
        4:'KeyQ',      // LB / L1: olhar para trás (segura)
        5:'KeyH',      // RB / R1: buzina/sirene (segura)
        8:'Tab',       // Select: mapa
        9:'Escape',    // Start: pausa/fechar
        10:'KeyK',     // L3: comércio/atividades
        11:'KeyV',     // R3: câmera
        12:'KeyG',     // D-pad cima: zoom do radar
        13:'KeyL',     // D-pad baixo: faróis
        14:'KeyT',     // D-pad esquerda: navegação para casa
        15:'KeyF'      // D-pad direita: salvar em casa
    };
    static HOLD = new Set(['Space','ShiftLeft','KeyQ','KeyH','KeyU']);

    static deadzone(v,dz=DriverGamepad.DEADZONE){
        const a=Math.abs(v);
        if(!(a>dz))return 0;
        return Math.sign(v)*Math.min(1,(a-dz)/(1-dz));
    }
    /** Função pura: lê um estado de gamepad e devolve a intenção de direção. */
    static axes(pad){
        const b=i=>pad.buttons?.[i]?.value??(pad.buttons?.[i]?.pressed?1:0);
        // Só o stick esquerdo esterça: o D-pad é reservado a atalhos (T/F/G/L).
        const steer=DriverGamepad.deadzone(pad.axes?.[0]||0);
        const gas=Math.max(0,Math.min(1,b(7))),brake=Math.max(0,Math.min(1,b(6)));
        return {steer,throttle:gas-brake,gas,brake};
    }

    constructor(game){
        this.game=game;
        this.pad=null;
        this.prev={};
        this.state={up:false,down:false,left:false,right:false};
        this.rumbleAt=0;this.lastDamage=0;
        this.raf=0;
        if(typeof window==='undefined'||!navigator.getGamepads)return;
        window.addEventListener('gamepadconnected',e=>{
            this.toast('🎮 Controle conectado: '+String(e.gamepad.id).slice(0,40));
        });
        window.addEventListener('gamepaddisconnected',()=>{
            this.release();this.pad=null;this.toast('🎮 Controle desconectado');
        });
        const loop=()=>{this.raf=requestAnimationFrame(loop);try{this.poll()}catch(_){}};
        this.raf=requestAnimationFrame(loop);
    }
    toast(text){
        const el=document.getElementById('asset-loader-status')||document.getElementById('mission-status');
        if(this.game?.showGarageStatus)this.game.showGarageStatus(text);
        else if(el)el.textContent=text;
    }
    active(){
        const pads=navigator.getGamepads?.()||[];
        for(const p of pads)if(p&&p.connected&&p.mapping!=='')return p;
        for(const p of pads)if(p&&p.connected)return p;
        return null;
    }
    key(type,code){
        window.dispatchEvent(new KeyboardEvent(type,{code,bubbles:true,cancelable:true}));
    }
    release(){
        const g=this.game;
        for(const [k,v] of Object.entries(this.state))if(v){g.input[k]=false;this.state[k]=false}
        if(g.input){delete g.input.steerAxis;delete g.input.throttleAxis}
        for(const [i,code] of Object.entries(DriverGamepad.BUTTONS))
            if(this.prev[i]&&DriverGamepad.HOLD.has(code))this.key('keyup',code);
        this.prev={};
    }
    poll(){
        const g=this.game,pad=this.pad=this.active();
        if(!pad)return;
        const A=DriverGamepad.axes(pad);
        const blocked=g.loadingActive||g.isPaused;
        // Botões (bordas). Pausa/mapa/painel precisam funcionar bloqueados.
        for(const [i,code] of Object.entries(DriverGamepad.BUTTONS)){
            const down=!!pad.buttons?.[i]?.pressed;
            if(down===!!this.prev[i])continue;
            this.prev[i]=down;
            if(DriverGamepad.HOLD.has(code))this.key(down?'keydown':'keyup',code);
            else if(down){
                // B fecha mapa/painel abertos.
                this.key('keydown',code);this.key('keyup',code);
            }
        }
        // R94: LB+RB juntos = X (iniciar trabalho do veículo atual).
        const chord=!!(this.prev[4]&&this.prev[5]);
        if(chord&&!this._chord){this.key('keydown','KeyX');this.key('keyup','KeyX');}
        this._chord=chord;
        if((this.prev[1])&&(g.worldMap?.open||g.openWorld?.panel)&&!this._bClosed){
            this._bClosed=true;this.key('keydown','Escape');
        }else if(!this.prev[1])this._bClosed=false;
        if(blocked){
            for(const k of Object.keys(this.state))if(this.state[k]){g.input[k]=false;this.state[k]=false}
            delete g.input.steerAxis;delete g.input.throttleAxis;
            return;
        }
        const want={up:A.throttle>0.1,down:A.throttle<-0.1,
            left:A.steer<-0.3,right:A.steer>0.3};
        for(const k of Object.keys(want))
            if(want[k]!==this.state[k]){this.state[k]=want[k];g.input[k]=want[k]}
        // Analógico: positivo = esquerda no veículo do jogador.
        if(A.steer||A.throttle){
            g.input.steerAxis=-A.steer;g.input.throttleAxis=A.throttle;
        }else{delete g.input.steerAxis;delete g.input.throttleAxis}
        this.rumble(pad);
    }
    rumble(pad){
        const car=this.game.playerCar;
        if(!car||!pad.vibrationActuator)return;
        const d=Number(car.damage)||0,now=performance.now();
        if(d>this.lastDamage+0.5&&now-this.rumbleAt>180){
            this.rumbleAt=now;
            const mag=Math.min(1,(d-this.lastDamage)/12+.25);
            pad.vibrationActuator.playEffect?.('dual-rumble',
                {duration:140,strongMagnitude:mag,weakMagnitude:mag*.6}).catch?.(()=>{});
        }
        this.lastDamage=d;
    }
}
if(typeof module!=='undefined')module.exports={DriverGamepad};
