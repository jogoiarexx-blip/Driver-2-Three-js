/**
 * R92 — melhorias de HUD sem mexer na lógica do jogo:
 *  - bússola de objetivo: seta + distância até a marca da missão (ou destino/atividade);
 *  - dicas de controle contextuais (teclado ou controle, conforme o último dispositivo usado);
 *  - alertas: combustível baixo, carro quase destruído, procurado ativo;
 *  - barras com cores por severidade.
 * Só LÊ o estado do jogo e escreve no DOM; roda a ~8 Hz.
 */
class DriverHudR92 {
    static GLYPHS={
        keyboard:{exit:'E',map:'Tab',shop:'K',start:'J',camera:'V',horn:'H',pause:'Esc'},
        gamepad:{exit:'Y',map:'⧉',shop:'L3',start:'A',camera:'R3',horn:'RB',pause:'☰'}
    };
    /** Pura: ângulo (rad, sentido horário a partir da frente do carro) até o alvo. */
    static bearing(player,heading,target){
        const dx=target.x-player.x,dz=target.z-player.z;
        // Frente do carro: (sin h, cos h) (mesma convenção de DriverVehicleMount).
        const fx=Math.sin(heading),fz=Math.cos(heading);
        // A câmera fica atrás do carro olhando para +Z (h=0): +X aparece à
        // ESQUERDA da tela, então a direita do jogador é (-cos h, +sin h).
        const rx=-Math.cos(heading),rz=Math.sin(heading);
        const a=Math.atan2(dx*rx+dz*rz,dx*fx+dz*fz);
        return a;
    }
    static format(m){
        if(!Number.isFinite(m))return '';
        return m>=1000?(m/1000).toFixed(1)+' km':Math.round(m/5)*5+' m';
    }
    /** Pura: severidade de uma barra 0-100 → classe. */
    static severity(pct,invert=false){
        const v=invert?100-pct:pct;
        return v>=80?'crit':v>=55?'warn':'ok';
    }
    constructor(game){
        this.game=game;this.last=0;this.lastInput='keyboard';
        if(typeof document==='undefined')return;
        this.injectStyle();this.build();
        window.addEventListener('keydown',e=>{if(e.isTrusted!==false&&!e.__pad)this.lastInput='keyboard'},true);
        window.addEventListener('gamepadconnected',()=>{this.lastInput='gamepad'});
        // Botões do controle emitem KeyboardEvent sintético; detecta por leitura direta.
        this.padWatch=setInterval(()=>{
            const pads=navigator.getGamepads?.()||[];
            for(const p of pads)if(p&&p.buttons?.some(b=>b.pressed)||p?.axes?.some(a=>Math.abs(a)>.5))
                this.lastInput='gamepad';
        },400);
    }
    injectStyle(){
        const s=document.createElement('style');s.id='hud-r92-style';
        s.textContent=`
#hud-r92-compass{position:fixed;bottom:46px;left:50%;transform:translateX(-50%);z-index:21;display:none;align-items:center;gap:8px;
 padding:5px 12px;border-radius:999px;background:rgba(2,6,23,.82);border:1px solid rgba(250,204,21,.55);pointer-events:none;
 font:800 12px 'Chakra Petch',Consolas,monospace;color:#fde68a;letter-spacing:.5px;box-shadow:0 2px 10px rgba(0,0,0,.45)}
#hud-r92-compass.on{display:flex}
#hud-r92-arrow{width:22px;height:22px;transition:transform .12s linear;filter:drop-shadow(0 0 3px rgba(250,204,21,.7))}
#hud-r92-label{max-width:210px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:#cbd5e1;font-weight:600;font-size:11px}
#hud-r92-hints{position:fixed;left:50%;bottom:10px;transform:translateX(-50%);z-index:19;display:flex;gap:6px;flex-wrap:wrap;
 justify-content:center;max-width:min(92vw,640px);pointer-events:none;opacity:.9}
#hud-r92-hints span{display:inline-flex;align-items:center;gap:5px;padding:3px 8px;border-radius:6px;background:rgba(2,6,23,.72);
 border:1px solid rgba(100,116,139,.55);color:#cbd5e1;font:600 10px 'Chakra Petch',sans-serif;text-transform:uppercase}
#hud-r92-hints b{min-width:18px;text-align:center;padding:1px 5px;border-radius:4px;background:#facc15;color:#0f172a;font:800 10px Consolas,monospace}
#hud-r92-alert{position:fixed;bottom:86px;left:50%;transform:translateX(-50%);z-index:22;display:none;padding:5px 14px;border-radius:6px;
 background:rgba(127,29,29,.9);border:1px solid #f87171;color:#fee2e2;font:800 12px 'Chakra Petch',sans-serif;letter-spacing:1px;
 pointer-events:none;animation:hudr92Pulse 1s infinite}
#hud-r92-alert.on{display:block}
#hud-r92-stamina{position:fixed;left:50%;bottom:84px;transform:translateX(-50%);z-index:21;width:150px;height:8px;border-radius:5px;display:none;
 background:rgba(2,6,23,.8);border:1px solid rgba(148,163,184,.5);overflow:hidden;pointer-events:none}
#hud-r92-stamina.on{display:block}
#hud-r92-stamina i{display:block;height:100%;width:100%;background:linear-gradient(90deg,#38bdf8,#4ade80);transition:width .1s linear}
#hud-r92-stamina.low i{background:linear-gradient(90deg,#f97316,#ef4444)}
@keyframes hudr92Pulse{50%{opacity:.55}}
#damage-bar.sev-warn{filter:saturate(1.2)}
#damage-bar.sev-crit,#felony-bar.sev-crit{animation:hudr92Pulse .8s infinite}
#hud-player-panel{border-radius:10px;box-shadow:0 4px 18px rgba(0,0,0,.45)}
#hud-player-panel .driver-bar-bg{height:10px!important;border-radius:6px}
@media (max-width:640px){#hud-r92-hints{display:none}#hud-r92-compass{bottom:150px}#hud-r92-alert{bottom:190px}}
@media (pointer:coarse){#hud-r92-hints{display:none}#hud-r92-compass{bottom:150px}#hud-r92-alert{bottom:190px}}`;
        document.head.appendChild(s);
    }
    build(){
        const mk=(id,html,cls='')=>{const d=document.createElement('div');d.id=id;d.className=cls;d.innerHTML=html;document.body.appendChild(d);return d};
        this.compass=mk('hud-r92-compass',
            '<svg id="hud-r92-arrow" viewBox="0 0 24 24"><path d="M12 2 L20 21 L12 16 L4 21 Z" fill="#facc15" stroke="#78350f" stroke-width="1.2" stroke-linejoin="round"/></svg>'+
            '<span id="hud-r92-dist">—</span><span id="hud-r92-label"></span>');
        this.hints=mk('hud-r92-hints','');
        this.alert=mk('hud-r92-alert','');
        this.stamina=mk('hud-r92-stamina','<i></i>');
        this.arrow=document.getElementById('hud-r92-arrow');
        this.dist=document.getElementById('hud-r92-dist');
        this.label=document.getElementById('hud-r92-label');
    }
    objective(){
        const g=this.game,pos=g.getPlayerPosition?.();
        if(!pos)return null;
        const ow=g.openWorld?.navTarget?.();
        if(ow&&Number.isFinite(ow.x))return {x:ow.x,z:ow.z,label:ow.label||'Destino'};
        let best=null,bd=1e9;
        for(const m of g.missionMarkers||[]){
            if(m.collected||!Number.isFinite(m.x))continue;
            const d=Math.hypot(m.x-pos.x,m.z-pos.z);
            if(d<bd){bd=d;best=m}
        }
        return best?{x:best.x,z:best.z,label:g.missionType?String(g.missionTitle||'Objetivo'):'Objetivo'}:null;
    }
    update(now){
        if(typeof document==='undefined'||!this.compass)return;
        if(now-this.last<120)return;this.last=now;
        const g=this.game;
        const live=!g.loadingActive&&!g.isPaused&&!g.gameEnded;
        const pos=g.getPlayerPosition?.();
        const car=g.playerCar;
        // ---- bússola
        const obj=live&&pos?this.objective():null;
        if(obj){
            const h=g.mode==='driving'?(car?.heading||0):(g.tanner?.heading||0);
            const a=DriverHudR92.bearing(pos,h,obj);
            this.arrow.style.transform='rotate('+a+'rad)';
            this.dist.textContent=DriverHudR92.format(Math.hypot(obj.x-pos.x,obj.z-pos.z));
            this.label.textContent=obj.label||'';
            this.compass.classList.add('on');
        }else this.compass.classList.remove('on');
        // ---- dicas
        const set=DriverHudR92.GLYPHS[this.lastInput]||DriverHudR92.GLYPHS.keyboard;
        const driving=g.mode==='driving';
        const items=[[set.map,'Mapa'],[set.shop,'Comércio'],[set.exit,driving?'Sair':'Entrar'],[set.camera,'Câmera'],[set.horn,'Buzina']];
        const startBtn=document.getElementById('btn-start-nearby-mission');
        if(startBtn&&!startBtn.classList.contains('hidden'))
            items.unshift([set.start,'Iniciar missão']);
        const html=live?items.map(([k,t])=>'<span><b>'+k+'</b>'+t+'</span>').join(''):'';
        if(html!==this._hintHtml){this._hintHtml=html;this.hints.innerHTML=html}
        // ---- fôlego (só a pé e quando não está cheio)
        const st=Number(g.tanner?.stamina);
        const showSt=live&&g.mode==='on_foot'&&Number.isFinite(st)&&st<99;
        this.stamina.classList.toggle('on',!!showSt);
        if(showSt){
            this.stamina.firstChild.style.width=st.toFixed(0)+'%';
            this.stamina.classList.toggle('low',!!g.tanner.exhausted||st<25);
        }
        // ---- alertas e severidade das barras
        const msgs=[];
        const eco=g.openWorld?.economy,fuel=eco?.state?.settings?.fuelEnabled===false?NaN:
            (Number(eco?.state?.fuel)/(Number(DriverEconomy?.FUEL_MAX)||100)*100);
        const dmg=Number(car?.damage)||0;
        if(live&&Number.isFinite(fuel)&&fuel<=12)msgs.push('⛽ COMBUSTÍVEL BAIXO');
        if(live&&dmg>=80)msgs.push('🔧 CARRO QUASE DESTRUÍDO');
        const txt=msgs.join('  •  ');
        if(txt!==this._alertTxt){this._alertTxt=txt;this.alert.textContent=txt;this.alert.classList.toggle('on',!!txt)}
        const db=document.getElementById('damage-bar'),fb=document.getElementById('felony-bar');
        if(db)db.className=db.className.replace(/ ?sev-\w+/g,'')+' sev-'+DriverHudR92.severity(dmg);
        if(fb)fb.className=fb.className.replace(/ ?sev-\w+/g,'')+' sev-'+DriverHudR92.severity(Number(g.felony)||0);
    }
}
if(typeof module!=='undefined'&&module.exports)module.exports=DriverHudR92;
