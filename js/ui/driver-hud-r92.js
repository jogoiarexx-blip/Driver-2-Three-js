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
        this.injectStyle();this.build();this.buildMissionPanel();this.bindInstruments();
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
@media (pointer:coarse){#hud-r92-hints{display:none}#hud-r92-compass{bottom:150px}#hud-r92-alert{bottom:190px}}

/* R99 — HUD premium, sem recursos GPU adicionais */
#hud-player-panel.hud-r99{width:clamp(250px,24vw,320px)!important;max-width:43vw!important;gap:6px!important;padding:10px!important;border:1px solid #438697!important;border-radius:14px!important;background:linear-gradient(155deg,rgba(8,21,31,.95),rgba(5,10,18,.91))!important;box-shadow:0 3px 14px #0007,inset 0 1px 0 #80c5d51c!important;backdrop-filter:none!important;max-height:calc(100vh - 180px);max-height:calc(100dvh - 180px);overflow:auto;scrollbar-width:thin}
#hud-player-panel.hud-r99 #ow-hud{margin:0 0 2px;padding:5px 2px 7px;border:0;border-bottom:1px solid #334c5a;border-radius:0;background:none;box-shadow:none}
#hud-player-panel.hud-r99 #ow-money{gap:6px;flex-wrap:wrap;text-shadow:none}
#hud-player-panel.hud-r99 #ow-balance{font-size:clamp(20px,2vw,29px);color:#4ade80;letter-spacing:.02em}
#hud-player-panel.hud-r99 #ow-wanted{letter-spacing:1px;color:#fbbf24!important}
#hud-player-panel.hud-r99 .driver-bar-bg{height:7px!important;border:1px solid #58707e;border-radius:99px!important;padding:0}
#hud-player-panel.hud-r99 #player-state-badge{border-color:#365667;background:#142631;color:#fde68a}
#hud-player-panel.hud-r99 .r99-source{display:none!important}
#hud-r99-mission{min-width:0;flex-shrink:0;border:1px solid #d4a73c;border-radius:10px;background:linear-gradient(120deg,#29241580,#0a1420);overflow:hidden;color:#f8fafc}
#hud-r99-mission summary{display:flex;align-items:center;gap:7px;padding:8px;list-style:none;cursor:pointer;touch-action:manipulation;min-height:40px}
#hud-r99-mission summary::-webkit-details-marker{display:none}
#hud-r99-mission summary:focus-visible{outline:2px solid #67e8f9;outline-offset:-3px}
#hud-r99-mission .r99-target{font-size:23px;line-height:1;color:#fbbf24}
#hud-r99-mission .r99-heading{min-width:0;flex:1;display:flex;flex-direction:column;gap:2px}
#hud-r99-kind{font:800 10px/1.1 'Chakra Petch',sans-serif;letter-spacing:.07em;color:#fbbf24}
#hud-r99-title{font:700 13px/1.25 'Chakra Petch',sans-serif;overflow-wrap:anywhere}
#hud-r99-metric{font:800 11px/1.2 Consolas,monospace;color:#fbbf24;white-space:nowrap;font-variant-numeric:tabular-nums}
#hud-r99-metric:empty{display:none}
#hud-r99-mission .r99-chevron{width:7px;height:7px;border-right:2px solid #fbbf24;border-bottom:2px solid #fbbf24;transform:rotate(45deg);flex:none;margin:0 2px 3px}
#hud-r99-mission[open] .r99-chevron{transform:rotate(225deg);margin-top:5px}
#hud-r99-detail{border-top:1px solid #d4a73c44;padding:7px 9px 9px;color:#cbd5e1;font:600 11px/1.4 'Chakra Petch',sans-serif;overflow-wrap:anywhere;max-height:94px;overflow:auto}
#hud-r99-detail:empty{display:none}
#hud-player-panel.hud-r99 #btn-start-nearby-mission{border-radius:7px;min-height:34px}
#hud-player-panel.hud-r99 #driver-hud-weather-controls{border-color:#334c5a;padding-top:5px;margin-top:0!important}
#hud-player-panel.hud-r99 #driver-hud-weather-controls button{background:#142430;border-color:#385461;border-radius:5px}
#radar-container{border-color:#72a6b9!important;box-shadow:0 0 0 1px #d4a73c,0 4px 14px #0008!important}
#btn-main-menu,#d2-map-btn{border-radius:9px!important;border-color:#d4a73c!important;background:#0a1722ed!important;color:#f8fafc!important}
#hud-r92-hints{gap:0;padding:3px 6px;border:1px solid #438697;border-radius:12px;background:#0a1722e8;box-shadow:0 3px 12px #0007}
#hud-r92-hints:empty{display:none}
#hud-r92-hints span{border:0;background:none;border-radius:0;padding:3px 9px}
#hud-r92-hints span+span{border-left:1px solid #436474}
#hud-r92-hints b{background:#172330;color:#fbbf24;border:1px solid #d4a73c}
@media(max-width:767px),(max-height:520px){
 #hud-player-panel.hud-r99{width:clamp(144px,42vw,215px)!important;max-width:48vw!important;padding:6px!important;gap:4px!important;max-height:calc(100vh - 130px);max-height:calc(100dvh - 130px)}
 #hud-player-panel.hud-r99 #ow-balance{font-size:19px}
 #hud-r99-mission summary{padding:6px;gap:4px;min-height:38px}
 #hud-r99-mission .r99-target{font-size:17px}
 #hud-r99-title{font-size:11px}
 #hud-r99-kind,#hud-r99-metric{font-size:9px}
 #hud-r99-detail{font-size:10px;max-height:65px}
}
`;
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
    /** R99: presentation only; preserves the real mission state. */
    static missionView({active=false,title='',timer='',progress='',objective='',guidance='',pending='',distance=''}={}){
        const parts=pending.split(' • ').filter(Boolean);
        const at=parts.findIndex(p=>/^\d+\s*m$/i.test(p));
        const meters=at>=0?parts[at].replace(/\s*m$/i,' m'):'';
        if(active)return {kind:'MISSÃO ATUAL',title:title||'Missão em andamento',metric:timer||distance,
            detail:[progress,objective,guidance].filter(Boolean).join(' • ')};
        if(parts.length)return {kind:'PRÓXIMA MISSÃO',title:(at>=0?parts.slice(0,at):parts).join(' • '),
            metric:meters||distance,detail:at>=0?parts.slice(at+1).join(' • '):''};
        return {kind:'MISSÕES',title:'Passeio livre',metric:'',detail:'Explore a cidade ou escolha uma missão no menu.'};
    }
    buildMissionPanel(){
        const panel=document.getElementById('hud-player-panel');
        if(!panel)return;
        const existing=document.getElementById('hud-r99-mission');
        if(existing){
            this.missionPanel=existing;
            this.missionNodes=['kind','title','metric','detail'].map(k=>document.getElementById('hud-r99-'+k));
            return;
        }
        const card=document.createElement('details');
        card.id='hud-r99-mission';
        card.innerHTML='<summary><span class="r99-target" aria-hidden="true">◎</span><span class="r99-heading"><span id="hud-r99-kind">MISSÕES</span><strong id="hud-r99-title">Passeio livre</strong></span><span id="hud-r99-metric"></span><span class="r99-chevron" aria-hidden="true"></span></summary><div id="hud-r99-detail"></div>';
        const start=document.getElementById('btn-start-nearby-mission');
        const weather=document.getElementById('driver-hud-weather-controls');
        panel.insertBefore(card,weather||null);
        if(start)card.after(start);
        const pending=document.getElementById('driver-mission-start-status');
        if(pending)pending.classList.add('r99-source');
        panel.classList.add('hud-r99');
        let saved=null;
        try{saved=localStorage.getItem('driver-hud-r99-mission-open')}catch(_){}
        const compact=typeof matchMedia==='function'&&matchMedia('(max-width: 767px), (max-height: 520px)').matches;
        card.open=saved===null?!compact:saved==='1';
        card.addEventListener('toggle',()=>{
            try{localStorage.setItem('driver-hud-r99-mission-open',card.open?'1':'0')}catch(_){}
        });
        card.querySelector('summary').addEventListener('keydown',e=>{
            if(e.key==='Enter'||e.key===' ')e.stopPropagation();
        });
        this.missionPanel=card;
        this.missionNodes=['kind','title','metric','detail'].map(k=>document.getElementById('hud-r99-'+k));
    }
    updateMissionPanel(distance){
        if(!this.missionPanel)return;
        const read=(id,visible=false)=>{
            const el=document.getElementById(id);
            return el&&(!visible||!el.classList.contains('hidden'))?el.textContent.trim():'';
        };
        const view=DriverHudR92.missionView({active:!!this.game.missionActive,title:read('mission-title'),
            timer:read('mission-timer',true),progress:read('mission-compact-progress'),objective:read('objective-banner'),
            guidance:read('chicago-mission-guidance',true),pending:read('driver-mission-start-status',true),distance});
        const values=[view.kind,view.title,view.metric,view.detail];
        this.missionNodes.forEach((el,i)=>{if(el&&el.textContent!==values[i])el.textContent=values[i]});
    }
    bindInstruments(){
        const btn=document.getElementById('gps-r100-open');
        if(btn&&!btn.dataset.bound){
            btn.dataset.bound='1';
            btn.addEventListener('click',()=>document.getElementById('d2-map-btn')?.click());
        }
    }
    static fuelView(state,max=100){
        if(!state||!Number.isFinite(state.fuel)||!(max>0))return {pct:0,label:'—',low:false};
        if(state.settings?.fuelEnabled===false)return {pct:100,label:'CLÁSSICO',low:false};
        const pct=Math.max(0,Math.min(100,Math.round(state.fuel/max*100)));
        return {pct,label:pct+'%',low:pct<=12};
    }
    static pathMeters(pos,path){
        let d=0,p=pos;
        for(const n of path||[]){d+=Math.hypot(n.x-p.x,n.z-p.z);p=n}
        return d;
    }
    campaignRoute(pos,target,now){
        const g=this.game,city=g.city;
        if(!city||!target||!pos||typeof DriverPursuitNavigation==='undefined')return null;
        const key=[g.currentCityKey,Math.round(target.x),Math.round(target.z),!!city.bridgeRaised].join(':');
        const old=this._campaignRoute;
        if(old&&old.city===city&&old.key===key){
            if(now-old.at<2200)return old.path;
            if(Math.hypot(pos.x-old.x,pos.z-old.z)<35&&now-old.at<10000)return old.path;
        }
        let path=null;
        try{path=DriverPursuitNavigation.plan(city,pos,target)}catch(_){}
        this._campaignRoute={city,key,at:now,x:pos.x,z:pos.z,path};
        return path;
    }
    static drawGpsRoute(ctx,pos,scale,target,path){
        if(!target)return;
        const points=path?.length?path:[target];
        ctx.save();ctx.lineJoin='round';ctx.lineCap='round';
        ctx.setLineDash(path?.length?[]:[3,5]);
        ctx.beginPath();ctx.moveTo(0,0);
        for(const n of points)ctx.lineTo((n.x-pos.x)*scale,-(n.z-pos.z)*scale);
        ctx.strokeStyle='#07111c';ctx.lineWidth=5.5;ctx.stroke();
        ctx.strokeStyle='#fbbf24';ctx.lineWidth=3;ctx.stroke();
        ctx.restore();
    }
    updateInstruments(pos,live,now){
        const g=this.game,ow=g.openWorld;
        const fuel=DriverHudR92.fuelView(ow?.economy?.state,typeof DriverEconomy!=='undefined'?DriverEconomy.FUEL_MAX:100);
        const box=document.getElementById('r100-fuel'),fill=document.getElementById('r100-fuel-fill'),value=document.getElementById('r100-fuel-value');
        if(fill&&fill.style.width!==fuel.pct+'%')fill.style.width=fuel.pct+'%';
        if(value&&value.textContent!==fuel.label)value.textContent=fuel.label;
        if(box)box.classList.toggle('low',fuel.low);
        const north=document.getElementById('gps-r100-north');
        if(north&&pos){const a=Number(pos.heading)||0;north.style.transform='rotate('+a+'rad)';north.firstElementChild.style.transform='rotate('+(-a)+'rad)'}
        let target=null,path=null;
        if(live&&pos&&!g.interiorPlace){
            const owTarget=ow?.navTarget?.();
            if(owTarget&&(ow.filters?.trabalhos||!ow.job)){target=owTarget;path=ow.route?.path}
            else if(g.landmarkNavigationR56?.target&&g.landmarkNavigationR56?.path?.length){
                path=g.landmarkNavigationR56.path;target={...path[path.length-1],label:'Destino turístico'};
            }else if(g.navigationHome){target={...g.city.safeHouseZone,label:'Casa de Tanner'}}
            else{
                const pending=document.getElementById('driver-mission-start-status');
                const starter=g.city?.missionStart;
                if(!g.missionActive&&starter&&pending&&!pending.classList.contains('hidden')){
                    target={x:starter.x,z:starter.z,label:'Próxima missão'};
                    path=this.campaignRoute(pos,target,now);
                }else if(g.missionActive){target=this.objective();path=null}
            }
        }
        const caption=document.getElementById('gps-r100-caption');
        if(caption)caption.classList.toggle('hidden',!target);
        if(target&&pos){
            const distance=DriverHudR92.format(path?.length?DriverHudR92.pathMeters(pos,path):Math.hypot(target.x-pos.x,target.z-pos.z));
            const d=document.getElementById('gps-r100-distance'),n=document.getElementById('gps-r100-destination');
            if(d&&d.textContent!==distance)d.textContent=distance;
            const label=(target.label||'Destino')+(path?.length?'':' · direto');
            if(n&&n.textContent!==label)n.textContent=label;
        }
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
        this.updateMissionPanel(obj&&pos?DriverHudR92.format(Math.hypot(obj.x-pos.x,obj.z-pos.z)):'');
        this.updateInstruments(pos,live,now);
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
