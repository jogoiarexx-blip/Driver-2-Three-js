/**
 * R95 — Vozes e interação dos pedestres.
 *
 * - Conversa de rua: pedestres próximos falam de vez em quando (voz sintetizada do
 *   navegador, pt-BR quando existir; sempre com legenda na tela).
 * - Reações: tiro (gritos), buzina, batida, correr atrás do pedestre.
 * - Interação: a pé, perto de um pedestre, `Y` conversa (cumprimento, dica, piada).
 * Cada pedestre tem tom/velocidade próprios (derivados do índice). Uma voz por vez,
 * com intervalo mínimo, para não poluir o áudio nem custar desempenho.
 */
class DriverPedestrianVoicesR95 {
    static LINES={
        ambient:['Que calor hoje…','Esse trânsito está impossível.','Você viu o jogo ontem?','Preciso de um café.',
            'Chicago nunca dorme.','Será que vai chover?','Estou atrasado de novo.','Esse vento vem do lago.'],
        horn:['Ei! Olha a buzina!','Que barulho é esse?!','Calma, motorista!'],
        crash:['Meu Deus!','Que loucura!','Alguém chame a polícia!'],
        gun:['Ele tem uma arma!','Socorro!','Corre!','Não atira, por favor!'],
        near:['Ei, cuidado!','Opa, com licença.','Vai com calma!'],
        talk:['Olá! Tudo bem por aqui?','Dizem que a polícia está atenta hoje.','Se precisa de carro, tem uma concessionária na região.',
            'Posto de gasolina? Siga o mapa, tem um perto.','Precisa de táxi? É só entrar em um e apertar X.',
            'Não procuro confusão, amigo.','Boa sorte lá fora.'],
        talkGun:['Guarda isso, por favor!','Não quero problemas!']
    };
    constructor(game){
        this.game=game;this.cool=0;this.speaking=false;this.el=null;this.hideT=null;this.promptEl=null;
        this.voice=null;this.nearest=null;this.spoken=0;this.last={};
        this.hook();
    }
    static hash(i){let h=2166136261;const s=String(i);for(let k=0;k<s.length;k++){h^=s.charCodeAt(k);h=Math.imul(h,16777619);}return (h>>>0)/4294967295;}
    hook(){
        const a=this.game.audio;if(!a||a._voiceHooked)return;a._voiceHooked=true;
        const wrap=(name,fn)=>{const f=a[name];if(typeof f!=='function')return;
            a[name]=function(...args){try{fn()}catch(_){}return f.apply(this,args);};};
        wrap('playHorn',()=>this.react('horn',45,.25));
        wrap('playCrash',()=>this.react('crash',40,.6));
        wrap('playGunshot',()=>this.react('gun',70,1));
    }
    pedestrians(){return this.game.pedManager?.pedestrians||[];}
    pos(p){return (p.mesh||p.group)?.position||null;}
    findNear(radius,maxN=1){
        const me=this.game.getPlayerPosition?.();if(!me)return [];
        const out=[];
        this.pedestrians().forEach((p,i)=>{
            const q=this.pos(p);if(!q||(p.mesh||p.group).visible===false)return;
            const d=Math.hypot(q.x-me.x,q.z-me.z);
            if(d<radius)out.push({p,i,d});
        });
        return out.sort((a,b)=>a.d-b.d).slice(0,maxN);
    }
    pick(list,key){
        // evita repetir a mesma fala duas vezes seguidas
        let t;do{t=list[Math.floor(Math.random()*list.length)];}while(list.length>1&&t===this.last[key]);
        this.last[key]=t;return t;
    }
    say(ped,text,{priority=false}={}){
        if(!text||this.game.isPaused||this.game.loadingActive)return false;
        if(this.speaking&&!priority)return false;
        const v=DriverPedestrianVoicesR95.hash(ped.i);
        this.caption(text,ped.d);
        this.spoken++;this.speaking=true;
        const done=()=>{this.speaking=false;};
        try{
            const S=typeof speechSynthesis!=='undefined'?speechSynthesis:null;
            if(S&&typeof SpeechSynthesisUtterance!=='undefined'&&this.game.audio?.enabled!==false){
                if(priority)S.cancel();
                const u=new SpeechSynthesisUtterance(text);
                u.lang='pt-BR';
                if(!this.voice){const vs=S.getVoices?.()||[];
                    this.voice=vs.find(x=>/pt-BR/i.test(x.lang))||vs.find(x=>/^pt/i.test(x.lang))||null;}
                if(this.voice)u.voice=this.voice;
                u.pitch=.6+v*1.1;u.rate=.85+((v*7)%1)*.45;
                u.volume=Math.max(.15,Math.min(1,1-ped.d/70));
                u.onend=done;u.onerror=done;S.speak(u);
                setTimeout(done,6000);
                return true;
            }
        }catch(_){}
        setTimeout(done,Math.min(4000,900+text.length*55));
        return true;
    }
    caption(text,dist){
        if(typeof document==='undefined')return;
        if(!this.el){
            const el=document.createElement('div');el.id='hud-r95-ped-voice';
            el.style.cssText='position:fixed;left:50%;bottom:92px;transform:translateX(-50%);z-index:44;'+
                'max-width:70vw;padding:6px 12px;border-radius:10px;background:rgba(15,23,42,.78);color:#f8fafc;'+
                'font:600 15px sans-serif;pointer-events:none;opacity:0;transition:opacity .25s';
            document.body.appendChild(el);this.el=el;
        }
        this.el.textContent='🗣 '+text;this.el.style.opacity='1';
        clearTimeout(this.hideT);this.hideT=setTimeout(()=>{this.el.style.opacity='0';},2800);
    }
    /** Reação a um evento sonoro: pedestres perto comentam (1 a 2 por evento). */
    react(kind,radius,chance){
        const g=this.game;if(Math.random()>chance&&kind!=='gun')return;
        const list=this.findNear(radius,2);if(!list.length)return;
        list.forEach((n,k)=>{
            if(k===1&&Math.random()<.5)return;
            const text=this.pick(DriverPedestrianVoicesR95.LINES[kind],kind);
            this.say(n,text,{priority:kind==='gun'&&k===0});
            if(kind==='gun'){n.p.alarmed=true;}
        });
    }
    /** Interação com a tecla Y. */
    talk(){
        const g=this.game;if(g.mode!=='on_foot'||g.interiorPlace)return false;
        const n=this.findNear(3.6,1)[0];if(!n)return false;
        const armed=g.weaponR95?.drawn;
        const text=this.pick(armed?DriverPedestrianVoicesR95.LINES.talkGun:DriverPedestrianVoicesR95.LINES.talk,armed?'tg':'t');
        if(armed)n.p.alarmed=true;
        return this.say(n,text,{priority:true});
    }
    update(dt){
        const g=this.game;
        this.cool-=dt;
        if(g.isPaused||g.loadingActive)return;
        // Prompt de interação (a pé, perto de alguém, arma guardada ou não).
        const near=g.mode==='on_foot'&&!g.interiorPlace?this.findNear(3.6,1)[0]:null;
        this.nearest=near||null;
        this.updatePrompt(!!near&&!g.openWorld?.panel);
        // Conversa ambiente: a pé ou dirigindo devagar, de vez em quando.
        if(this.cool>0||this.speaking)return;
        const slow=g.mode==='on_foot'||Math.abs(g.playerCar?.speed||0)<6;
        if(!slow){this.cool=2;return;}
        const n=this.findNear(16,3);if(!n.length){this.cool=3;return;}
        const w=n[Math.floor(Math.random()*n.length)];
        const text=w.d<5&&g.mode==='on_foot'&&Math.random()<.5?
            this.pick(DriverPedestrianVoicesR95.LINES.near,'near'):
            this.pick(DriverPedestrianVoicesR95.LINES.ambient,'amb');
        this.say(w,text);
        this.cool=9+Math.random()*9;
    }
    updatePrompt(show){
        if(typeof document==='undefined')return;
        if(!this.promptEl){
            const el=document.createElement('div');el.id='hud-r95-ped-prompt';
            el.style.cssText='position:fixed;left:50%;bottom:130px;transform:translateX(-50%);z-index:43;'+
                'padding:4px 10px;border-radius:8px;background:rgba(15,23,42,.8);color:#fde68a;'+
                'font:700 13px sans-serif;pointer-events:none;display:none';
            el.textContent='[Y] Conversar';document.body.appendChild(el);this.promptEl=el;
        }
        this.promptEl.style.display=show?'block':'none';
    }
}
if(typeof window!=='undefined')window.DriverPedestrianVoicesR95=DriverPedestrianVoicesR95;
if(typeof module!=='undefined'&&module.exports)module.exports=DriverPedestrianVoicesR95;
