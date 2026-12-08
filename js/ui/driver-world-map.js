/**
 * CP12 — Mapa ampliável em tela cheia (R89).
 *
 * A base da cidade é desenhada UMA vez por cidade em um canvas fora da tela
 * a partir dos dados físicos reais: água (isWaterAt), prédios (as mesmas
 * caixas de colisão) e faixas dirigíveis (grade viária + bloqueios). Sobre
 * ela: estabelecimentos, imóveis, destino, rota A*, polícia e o jogador.
 *
 * Tab ou botão 🗺 abre/fecha. Roda do mouse/botões ± dão zoom; arrastar
 * move; clique marca o destino na faixa dirigível mais próxima.
 * O jogo fica pausado enquanto o mapa está aberto.
 */
class DriverWorldMap {
    static RES=3;          // metros por pixel da base
    constructor(game){
        this.game=game;
        this.open=false;this.base=null;this.baseKey=null;
        this.zoom=1;this.pan={x:0,z:0};
        if(typeof document==='undefined')return;
        this.buildDOM();
        window.addEventListener('keydown',e=>{
            if(e.code==='Tab'&&!e.repeat&&!this.game.loadingActive&&
                !this.game.openWorld?.panel&&(this.open||!this.game.isPaused)){
                e.preventDefault();e.stopImmediatePropagation();this.toggle();
            }else if(e.code==='Escape'&&this.open){
                e.preventDefault();e.stopImmediatePropagation();this.close();
            }
        },true);
    }
    static bounds(city){
        const b=city.worldBounds;
        if(b&&Number.isFinite(b.minX))return {minX:b.minX,maxX:b.maxX,minZ:b.minZ,maxZ:b.maxZ};
        const l=Number(city.worldLimit)||410;
        return {minX:-l,maxX:l,minZ:-l,maxZ:l};
    }
    /** Classificação de um ponto do mundo para a base do mapa. */
    static classify(city,x,z){
        if(city.isWaterAt?.(x,z))return 'water';
        const lane=city.outerStreets&&z>DriverOuterStreetNetwork.START_Z?
            DriverOuterStreetNetwork.contains(city,x,z):
            typeof DriverRoadGeometry!=='undefined'?
            DriverRoadGeometry.inDrivingLane(x,z,0):
            (Math.abs(x-Math.round(x/80)*80)<7||Math.abs(z-Math.round(z/80)*80)<7);
        const blocked=city.isPointBlocked?.(x,z,.4,.3);
        if(blocked)return 'building';
        if(lane)return 'road';
        if(city.isOnSidewalk?.(x,z))return 'sidewalk';
        return 'ground';
    }
    buildBase(){
        const city=this.game.city;
        const b=DriverWorldMap.bounds(city),R=DriverWorldMap.RES;
        const w=Math.ceil((b.maxX-b.minX)/R),h=Math.ceil((b.maxZ-b.minZ)/R);
        const c=document.createElement('canvas');c.width=w;c.height=h;
        const ctx=c.getContext('2d');
        const img=ctx.createImageData(w,h);
        const col={water:[29,78,216],building:[71,85,105],road:[203,213,225],
            sidewalk:[100,116,139],ground:[22,38,30]};
        const t0=performance.now();
        for(let py=0;py<h;py++){
            // Norte (+Z) para cima.
            const z=b.maxZ-(py+.5)*R;
            for(let px=0;px<w;px++){
                const x=b.minX+(px+.5)*R;
                const k=col[DriverWorldMap.classify(city,x,z)];
                const i=(py*w+px)*4;
                img.data[i]=k[0];img.data[i+1]=k[1];img.data[i+2]=k[2];img.data[i+3]=255;
            }
        }
        ctx.putImageData(img,0,0);
        this.buildMs=Math.round(performance.now()-t0);
        this.base={canvas:c,bounds:b,w,h};
        this.baseKey=this.game.currentCityKey+'|'+(city.cityGroup?.uuid||'');
    }
    buildDOM(){
        const css=document.createElement('style');
        css.textContent=`
#d2-map{position:fixed;inset:0;z-index:70;background:#020617f2;display:flex;font-family:Inter,sans-serif;color:#e2e8f0}
#d2-map.hidden{display:none}
#d2-map canvas{flex:1;min-width:0;cursor:crosshair;touch-action:none}
#d2-map aside{width:230px;padding:14px;border-left:2px solid #facc15;overflow:auto;background:#0f172a}
#d2-map h3{margin:0 0 6px;color:#facc15;font:800 18px 'Chakra Petch',sans-serif;letter-spacing:1px}
#d2-map label{display:flex;gap:6px;align-items:center;font-size:12px;margin:4px 0;cursor:pointer}
#d2-map .sw{width:10px;height:10px;border-radius:50%;display:inline-block}
#d2-map button{background:#facc15;color:#0f172a;border:0;border-radius:6px;padding:6px 9px;font:800 12px sans-serif;cursor:pointer;margin:2px}
#d2-map button.alt{background:#334155;color:#e2e8f0}
#d2-map small{color:#94a3b8;display:block;margin-top:6px;line-height:1.35}
@media (max-width:700px){#d2-map{flex-direction:column}#d2-map aside{width:auto;max-height:38vh;border-left:0;border-top:2px solid #facc15}}`;
        document.head.appendChild(css);
        const root=document.createElement('div');root.id='d2-map';root.className='hidden';
        root.setAttribute('role','dialog');root.setAttribute('aria-label','Mapa da cidade');
        root.innerHTML=`<canvas id="d2-map-canvas"></canvas><aside>
<h3>MAPA</h3><div id="d2-map-city" style="font-size:12px;margin-bottom:6px"></div>
<div><button data-z="in">＋</button><button data-z="out">－</button><button data-z="me" class="alt">Centralizar</button></div>
<div id="d2-map-filters"></div>
<div style="margin-top:8px"><button data-z="clear" class="alt">Limpar destino</button><button data-z="close" class="alt">Fechar (Tab)</button></div>
<small>Clique no mapa para marcar um destino; a rota segue as ruas dirigíveis. Arraste para mover, roda do mouse para zoom.</small>
<small id="d2-map-info"></small></aside>`;
        document.body.appendChild(root);
        this.root=root;this.canvas=root.querySelector('canvas');
        root.addEventListener('click',e=>{
            const b=e.target.closest('button[data-z]');if(!b)return;
            const a=b.dataset.z;
            if(a==='in')this.setZoom(this.zoom*1.4);
            if(a==='out')this.setZoom(this.zoom/1.4);
            if(a==='me'){this.pan={x:0,z:0};this.draw();}
            if(a==='clear'){this.game.openWorld?.setWaypoint(null);this.draw();}
            if(a==='close')this.close();
        });
        root.querySelector('#d2-map-filters').addEventListener('change',e=>{
            const k=e.target.dataset?.f;
            if(k&&this.game.openWorld){this.game.openWorld.filters[k]=e.target.checked;this.draw();}
        });
        const cv=this.canvas;
        cv.addEventListener('wheel',e=>{e.preventDefault();
            this.setZoom(this.zoom*(e.deltaY<0?1.2:1/1.2));},{passive:false});
        let drag=null;
        cv.addEventListener('pointerdown',e=>{drag={x:e.clientX,y:e.clientY,moved:0,pan:{...this.pan}};
            cv.setPointerCapture?.(e.pointerId);});
        cv.addEventListener('pointermove',e=>{
            if(!drag)return;
            const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
            drag.moved=Math.max(drag.moved,Math.hypot(dx,dy));
            const s=this.scale();
            this.pan={x:drag.pan.x-dx/s,z:drag.pan.z+dy/s};
            this.draw();
        });
        cv.addEventListener('pointerup',e=>{
            if(drag&&drag.moved<6)this.clickAt(e.offsetX,e.offsetY);
            drag=null;
        });
        // Botão no HUD (também para celular).
        const btn=document.createElement('button');btn.id='d2-map-btn';btn.type='button';
        btn.textContent='🗺 MAPA';btn.title='Mapa da cidade (Tab)';
        btn.style.cssText='position:fixed;right:12px;bottom:360px;z-index:40;background:#0f172aee;color:#facc15;'+
            'border:1px solid #facc15;border-radius:8px;padding:6px 10px;font:800 12px sans-serif;cursor:pointer';
        btn.addEventListener('click',()=>this.toggle());
        document.body.appendChild(btn);
        this.btn=btn;
    }
    toggle(){this.open?this.close():this.show();}
    show(){
        const g=this.game;
        if(!g.city?.ready)return false;
        const key=g.currentCityKey+'|'+(g.city.cityGroup?.uuid||'');
        if(!this.base||this.baseKey!==key)this.buildBase();
        for(const k of Object.keys(g.input||{}))g.input[k]=false;
        this._wasPaused=g.isPaused;g.isPaused=true;
        this.open=true;this.root.classList.remove('hidden');
        this.pan={x:0,z:0};
        this.renderFilters();
        this.resize();this.draw();
        return true;
    }
    close(){
        if(!this.open)return;
        this.open=false;this.root.classList.add('hidden');
        this.game.isPaused=!!this._wasPaused;
        this.game.lastTime=performance.now();
    }
    renderFilters(){
        const ow=this.game.openWorld;if(!ow)return;
        const sw={oficinas:'#fb923c',concessionarias:'#22d3ee',postos:'#facc15',
            restaurantes:'#fb7185',propriedades:'#e2e8f0',trabalhos:'#facc15',secretos:'#fbbf24',policia:'#60a5fa'};
        if(!('policia' in ow.filters))ow.filters.policia=true;
        const names={...DriverOpenWorld.FILTERS,policia:'Polícia'};
        this.root.querySelector('#d2-map-filters').innerHTML=Object.entries(names).map(([k,l])=>
            `<label><input type="checkbox" data-f="${k}" ${ow.filters[k]?'checked':''}><span class="sw" style="background:${sw[k]||'#fff'}"></span>${l}</label>`).join('');
        this.root.querySelector('#d2-map-city').textContent=
            (this.game.currentCityKey||'').toUpperCase()+' • base em '+(this.buildMs??0)+' ms';
    }
    resize(){
        const r=this.canvas.getBoundingClientRect();
        const dpr=Math.min(2,window.devicePixelRatio||1);
        this.canvas.width=Math.max(200,r.width*dpr);this.canvas.height=Math.max(200,r.height*dpr);
        this.dpr=dpr;
    }
    /** Pixels de tela por metro do mundo. */
    scale(){
        const b=this.base.bounds;
        const fit=Math.min(this.canvas.width/(b.maxX-b.minX),this.canvas.height/(b.maxZ-b.minZ))/(this.dpr||1);
        return fit*this.zoom;
    }
    setZoom(z){this.zoom=Math.max(.6,Math.min(8,z));this.draw();}
    center(){
        const p=this.game.openWorld?.playerPos()||{x:0,z:0};
        return {x:p.x+this.pan.x,z:p.z+this.pan.z};
    }
    toScreen(x,z){
        const s=this.scale(),c=this.center();
        const W=this.canvas.width/(this.dpr||1),H=this.canvas.height/(this.dpr||1);
        return {x:W/2+(x-c.x)*s,y:H/2-(z-c.z)*s};
    }
    toWorld(sx,sy){
        const s=this.scale(),c=this.center();
        const W=this.canvas.width/(this.dpr||1),H=this.canvas.height/(this.dpr||1);
        return {x:c.x+(sx-W/2)/s,z:c.z-(sy-H/2)/s};
    }
    /** Destino: ponto clicado ajustado à faixa dirigível mais próxima. */
    clickAt(sx,sy){
        const ow=this.game.openWorld;if(!ow)return;
        const w=this.toWorld(sx,sy);
        const place=ow.places.find(p=>{const q=this.toScreen(p.x,p.z);
            return Math.hypot(q.x-sx,q.y-sy)<12;});
        if(place){ow.setWaypoint(place);this.draw();return;}
        const snap=DriverWorldMap.snapToRoad(this.game.city,w.x,w.z);
        if(!snap){this.info('Sem rua dirigível perto desse ponto.');return;}
        ow.waypoint={x:snap.x,z:snap.z,label:'Marcador do mapa'};ow.route=null;
        ow.updateRoute();this.draw();
    }
    static snapToRoad(city,x,z){
        if(city.outerStreets&&z>DriverOuterStreetNetwork.START_Z)return DriverOuterStreetNetwork.snap(city,x,z);
        const STEP=80,cx=Math.round(x/STEP)*STEP,cz=Math.round(z/STEP)*STEP;
        // Projeção na rua N-S ou L-O mais próxima; testa faixa livre/seca.
        const options=[{x:cx+4,z},{x:cx-4,z},{x,z:cz+4},{x,z:cz-4}]
            .sort((a,b)=>Math.hypot(a.x-x,a.z-z)-Math.hypot(b.x-x,b.z-z));
        for(const o of options){
            if(Math.hypot(o.x-x,o.z-z)>60)continue;
            if(city.isWaterAt?.(o.x,o.z)||city.isPointBlocked?.(o.x,o.z,1.4,.3))continue;
            return o;
        }
        return null;
    }
    info(t){const el=this.root?.querySelector('#d2-map-info');if(el)el.textContent=t;}
    draw(){
        if(!this.open||!this.base)return;
        const g=this.game,ow=g.openWorld,ctx=this.canvas.getContext('2d'),dpr=this.dpr||1;
        const W=this.canvas.width/dpr,H=this.canvas.height/dpr;
        ctx.setTransform(dpr,0,0,dpr,0,0);
        ctx.fillStyle='#020617';ctx.fillRect(0,0,W,H);
        const b=this.base.bounds,tl=this.toScreen(b.minX,b.maxZ),s=this.scale();
        ctx.imageSmoothingEnabled=this.zoom<2;
        ctx.drawImage(this.base.canvas,tl.x,tl.y,(b.maxX-b.minX)*s,(b.maxZ-b.minZ)*s);
        const f=ow?.filters||{};
        const dot=(x,z,color,r=5,text=null)=>{
            const p=this.toScreen(x,z);
            ctx.fillStyle=color;ctx.strokeStyle='#020617';ctx.lineWidth=2;
            ctx.beginPath();ctx.arc(p.x,p.y,r,0,Math.PI*2);ctx.fill();ctx.stroke();
            if(text){ctx.fillStyle='#f8fafc';ctx.font='bold 11px sans-serif';ctx.textAlign='left';
                ctx.fillText(text,p.x+r+3,p.y+4);}
        };
        // Rota A*.
        const t=ow?.navTarget();
        if(t){
            const pos=ow.playerPos(),p0=this.toScreen(pos.x,pos.z);
            ctx.strokeStyle=ow.job?'#facc15':'#38bdf8';ctx.lineWidth=4;ctx.lineJoin='round';
            ctx.beginPath();ctx.moveTo(p0.x,p0.y);
            if(ow.route?.path)for(const n of ow.route.path){const q=this.toScreen(n.x,n.z);ctx.lineTo(q.x,q.y);}
            else{ctx.setLineDash([8,6]);const q=this.toScreen(t.x,t.z);ctx.lineTo(q.x,q.y);}
            ctx.stroke();ctx.setLineDash([]);
            dot(t.x,t.z,ow.job?'#facc15':'#38bdf8',8,'📍 '+(t.label||'Destino'));
        }
        if(ow)for(const p of ow.places){
            const key=p.kind==='property'?'propriedades':DriverOpenWorld.BUSINESS[p.type].filter;
            if(!f[key])continue;
            const color=p.kind==='property'?(ow.economy.owns(p.id)?'#34d399':'#e2e8f0'):
                DriverOpenWorld.BUSINESS[p.type].radar;
            dot(p.x,p.z,color,6,this.zoom>=1.4?p.name:null);
        }
        const home=g.city.safeHouseZone;
        if(home)dot(home.x,home.z,'#86efac',6,'Casa de Tanner');
        if(f.policia!==false)for(const v of g.vehicles||[])
            if(v.isPolice&&v!==g.playerCar)dot(v.x,v.z,'#60a5fa',3.5);
        // Jogador (seta na direção do carro / Tanner).
        const pos=ow?ow.playerPos():{x:0,z:0},pp=this.toScreen(pos.x,pos.z);
        const h=g.mode==='driving'&&g.playerCar?g.playerCar.heading:(g.tanner?.heading||0);
        ctx.save();ctx.translate(pp.x,pp.y);ctx.rotate(-h+Math.PI);
        ctx.fillStyle='#fbbf24';ctx.strokeStyle='#020617';ctx.lineWidth=2;
        ctx.beginPath();ctx.moveTo(0,-11);ctx.lineTo(8,9);ctx.lineTo(0,4);ctx.lineTo(-8,9);ctx.closePath();
        ctx.fill();ctx.stroke();ctx.restore();
        // Rosa dos ventos e escala.
        ctx.fillStyle='#facc15';ctx.font='bold 14px sans-serif';ctx.textAlign='center';
        ctx.fillText('N ▲',W-34,26);
        const meters=100,len=meters*s;
        ctx.fillStyle='#e2e8f0';ctx.fillRect(16,H-22,len,4);
        ctx.font='11px sans-serif';ctx.textAlign='left';ctx.fillText(meters+' m',16,H-28);
        if(t)this.info('Destino a '+ow.routeMeters(pos,t)+' m'+(ow.route?.path?' pela rua.':' (linha direta: sem rota).'));
        else this.info('');
    }
}
if(typeof window!=='undefined')window.DriverWorldMap=DriverWorldMap;
