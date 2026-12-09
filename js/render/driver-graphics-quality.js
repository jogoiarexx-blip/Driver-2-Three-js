/**
 * CP14 — Qualidade gráfica, LOD de veículos e resolução dinâmica.
 *
 * Diagnóstico da baseline (tools/perf-probe.cjs, 2026-12-06): cerca de 90%
 * dos triângulos por quadro vinham dos GLBs de veículos (~39 mil por carro,
 * inclusive carros a 300 m cobertos pela névoa) e a sombra PCF suave 1024
 * renderizava a cena duas vezes. Este módulo NÃO altera física, colisões,
 * missões ou saves: apenas o que é desenhado.
 *
 *  - 4 presets: muito_baixo, baixo, medio, alto (persistidos no navegador).
 *  - LOD de veículos: carros de IA distantes trocam o GLB por um volume
 *    simples (2 caixas, 24 triângulos) e somem além da distância de corte.
 *    O carro do jogador, alvos de missão e veículos em animação de porta
 *    nunca são simplificados.
 *  - Resolução dinâmica com histerese, medida com o tempo REAL de quadro.
 */
class DriverGraphicsQuality {
    static KEY='driver2-graphics-v1';
    static ORDER=['muito_baixo','baixo','medio','alto'];
    static PRESETS={
        muito_baixo:{id:'muito_baixo',label:'Muito Baixo',pixelRatio:.75,
            minPixelRatio:.5,shadows:false,shadowMap:0,fogDensity:.0058,far:300,
            vehicleLod:40,vehicleCull:210,pedCull:50,antialias:false,aniso:1,dynamic:true},
        baixo:{id:'baixo',label:'Baixo',pixelRatio:1,minPixelRatio:.6,
            shadows:false,shadowMap:0,fogDensity:.0044,far:400,
            vehicleLod:65,vehicleCull:300,pedCull:75,antialias:false,aniso:1,dynamic:true},
        medio:{id:'medio',label:'Médio',pixelRatio:1.25,minPixelRatio:.75,
            shadows:true,shadowMap:512,fogDensity:.0034,far:560,
            vehicleLod:105,vehicleCull:470,pedCull:120,antialias:true,aniso:4,dynamic:true},
        alto:{id:'alto',label:'Alto',pixelRatio:1.85,minPixelRatio:1,
            shadows:true,shadowMap:1024,fogDensity:.0032,far:620,
            vehicleLod:170,vehicleCull:620,pedCull:235,antialias:true,aniso:8,dynamic:false}
    };
    static current=null;

    /** Escolha automática conservadora; o jogador pode mudar no menu. */
    static autoPreset(env={}){
        const coarse=!!env.coarse;
        const mem=Number(env.deviceMemory)||0;
        const cores=Number(env.cores)||0;
        if(coarse)return (mem&&mem<=3)||(cores&&cores<=4)?'muito_baixo':'baixo';
        if((mem&&mem<=4)||(cores&&cores<=2))return 'baixo';
        return 'medio';
    }
    static env(){
        if(typeof window==='undefined')return {};
        return {coarse:!!window.matchMedia?.('(pointer: coarse)').matches,
            deviceMemory:navigator?.deviceMemory,
            cores:navigator?.hardwareConcurrency};
    }
    static read(storage){
        try{
            const raw=storage?.getItem(this.KEY);
            const id=raw?JSON.parse(raw)?.preset:null;
            return this.PRESETS[id]?id:null;
        }catch(_){return null}
    }
    static write(storage,id){
        try{storage?.setItem(this.KEY,JSON.stringify({preset:id}));return true}
        catch(_){return false}
    }
    static storage(){
        try{return typeof window!=='undefined'?window.localStorage:null}
        catch(_){return null}
    }
    static resolve(id){
        return this.PRESETS[id]||this.PRESETS[this.autoPreset(this.env())];
    }

    /** Aplica o preset ao motor. Retorna o preset efetivo. */
    static apply(game,id,persist=false){
        const p=this.resolve(id);
        this.current=p;
        if(persist)this.write(this.storage(),p.id);
        if(!game)return p;
        const dpr=typeof window!=='undefined'?(Number(window.devicePixelRatio)||1):1;
        game._graphicsQuality=p;
        game._dynRes={scale:Math.min(dpr,p.pixelRatio),seconds:0,frames:0,
            slow:0,fast:0,changes:0,lastFps:null};
        game.renderer?.setPixelRatio?.(game._dynRes.scale);
        if(game.renderer&&typeof window!=='undefined')
            game.renderer.setSize(window.innerWidth,window.innerHeight);
        if(game.scene?.fog&&'density' in game.scene.fog)
            game.scene.fog.density=p.fogDensity;
        if(game.camera){game.camera.far=p.far;game.camera.updateProjectionMatrix?.();}
        if(game.dayNight){
            if(game.sunLight?.shadow&&p.shadowMap&&
                game.sunLight.shadow.mapSize.x!==p.shadowMap){
                game.sunLight.shadow.mapSize.set(p.shadowMap,p.shadowMap);
                game.sunLight.shadow.map?.dispose?.();
                game.sunLight.shadow.map=null;
            }
            const user=typeof window==='undefined'||
                window.DriverBoot?.settings?.shadows!==false;
            game.dayNight.setShadowsEnabled?.(p.shadows&&user);
        }else if(game.renderer?.shadowMap)game.renderer.shadowMap.enabled=p.shadows;
        game._anisoKey=null;   // reaplicar filtragem com o novo nível
        // O MSAA só muda ao recriar o contexto WebGL (próximo carregamento).
        if(persist&&game.renderer?.getContextAttributes){
            const aa=!!game.renderer.getContextAttributes()?.antialias;
            if(aa!==(p.antialias!==false))game._graphicsNeedsReload=true;
        }
        // Reavaliar todo o LOD de imediato com as novas distâncias.
        for(const v of game.vehicles||[])if(v)v._lodCheckAt=0;
        const sel=typeof document!=='undefined'?
            document.getElementById('driver-graphics-preset'):null;
        if(sel&&sel.value!==p.id)sel.value=p.id;
        return p;
    }

    /**
     * Controlador puro de resolução dinâmica (testável): recebe o estado,
     * o FPS medido na janela e devolve a nova escala ou null.
     */
    static nextScale(state,fps,preset,target){
        const lo=target*.8,hi=target*1.12;
        if(fps<lo){state.slow++;state.fast=0;}
        else if(fps>hi){state.fast++;state.slow=0;}
        else{state.slow=0;state.fast=0;}
        if(state.slow>=1&&state.scale>preset.minPixelRatio+1e-3){
            state.slow=0;
            return Math.max(preset.minPixelRatio,
                Math.round((state.scale-.125)*1000)/1000);
        }
        // Subir exige 3 janelas boas seguidas: evita oscilação.
        if(state.fast>=3&&state.scale<preset.pixelRatio-1e-3){
            state.fast=0;
            return Math.min(preset.pixelRatio,
                Math.round((state.scale+.125)*1000)/1000);
        }
        return null;
    }
    static updateDynamicResolution(game,realDt){
        const p=game?._graphicsQuality,s=game?._dynRes;
        if(!p||!s||!p.dynamic||!game.renderer)return;
        if(!Number.isFinite(realDt)||realDt<=0||game.isPaused||game.loadingActive)return;
        s.frames++;s.seconds+=Math.min(realDt,.5);
        if(s.seconds<2)return;
        const fps=s.frames/s.seconds;
        s.lastFps=Math.round(fps*10)/10;s.frames=0;s.seconds=0;
        const coarse=typeof window!=='undefined'&&
            !!window.matchMedia?.('(pointer: coarse)').matches;
        const dpr=typeof window!=='undefined'?(Number(window.devicePixelRatio)||1):1;
        const cap={...p,pixelRatio:Math.min(dpr,p.pixelRatio)};
        const next=this.nextScale(s,fps,cap,coarse?30:60);
        if(next!=null&&Math.abs(next-s.scale)>1e-3){
            s.scale=next;s.changes++;
            game.renderer.setPixelRatio(next);
        }
    }
    /**
     * Filtragem anisotrópica das texturas da cidade (asfalto/fachadas em
     * ângulo rasante ficam nítidos). Aplicada uma vez por cidade/preset.
     */
    static applyAnisotropy(game){
        const p=game?._graphicsQuality;
        if(!p||!game.renderer?.capabilities||!game.city?.ready)return 0;
        if(typeof DriverCityTextures!=='undefined')DriverCityTextures.update(game);
        const max=game.renderer.capabilities.getMaxAnisotropy?.()||1;
        const level=Math.max(1,Math.min(max,p.aniso||1));
        const state=game._dynRes;
        const pressured=p.dynamic&&state?.lastFps!=null&&
            state.scale<=p.minPixelRatio+.01&&state.lastFps<24;
        const surfaces=pressured?1:level;
        const key=[game.city.buildSequence,p.id,level,surfaces,
            game.city.driverSurfaceState?.revision||0,
            game.city.districtFacadeAtlas?1:0,game.city.districtShopAtlas?1:0].join('|');
        if(game._anisoKey===key)return 0;
        game._anisoKey=key;
        let n=0;const seen=new Set();
        game.scene.traverse(o=>{
            const mats=o.material?(Array.isArray(o.material)?o.material:[o.material]):[];
            for(const m of mats)for(const k of ['map','normalMap','roughnessMap']){
                const t=m?.[k];
                if(!t||!t.isTexture||seen.has(t))continue;
                seen.add(t);
                const desired=t.userData?.driverAdaptiveAnisotropy?surfaces:level;
                if(t.anisotropy!==desired){t.anisotropy=desired;t.needsUpdate=true;n++;}
            }
        });
        return n;
    }
    static pixelRatio(game){
        return game?._dynRes?.scale??null;
    }

    // ---------------------------------------------------------------
    // LOD de veículos
    // ---------------------------------------------------------------
    static proxyFor(vehicle){
        if(vehicle._lodProxy)return vehicle._lodProxy;
        const style=vehicle.bodyStyle;
        const bike=style==='motorcycle',bus=style==='bus',truck=style==='truck',
            limo=style==='limo';
        const w=bike?.7:bus?2.7:2.3,l=bike?2.2:bus?8:limo?7.2:truck?6.4:4.9;
        const h=bike?1.2:bus?3.3:truck?2.4:1.0;
        const cache=this._proxyCache||(this._proxyCache={geo:new Map(),mat:new Map()});
        const gk=[w,l,h].join('x');
        let geos=cache.geo.get(gk);
        if(!geos){
            const body=new THREE.BoxGeometry(w,h,l);body.translate(0,.35+h/2,0);
            const cab=new THREE.BoxGeometry(w*.86,bike?.5:h*.75,l*(bus?.95:.48));
            cab.translate(0,.35+h+(bike?.25:h*.37),bus?0:-l*.06);
            geos={body,cab};cache.geo.set(gk,geos);
        }
        const color=Number.isFinite(Number(vehicle.color))?Number(vehicle.color):0x777777;
        let mats=cache.mat.get(color);
        if(!mats){
            mats={body:new THREE.MeshLambertMaterial({color}),
                cab:new THREE.MeshLambertMaterial({color:0x1f2937})};
            cache.mat.set(color,mats);
        }
        if(!geos.wheels){
            // Rodas (4 caixas) e faixa de vidro numa só geometria cada:
            // silhueta de carro a distância, ainda ~1% do GLB completo.
            const parts=[];
            const wx=w/2,wz=l*.32,rad=bike?.36:bus?.55:.42;
            for(const [sx,sz] of bike?[[0,1],[0,-1]]:[[1,1],[-1,1],[1,-1],[-1,-1]]){
                const b=new THREE.BoxGeometry(bike?.18:.34,rad*2,rad*2);
                b.translate(sx*(bike?0:wx),rad,sz*wz);parts.push(b);
            }
            const paint=(geo,r,g2,b2)=>{
                const n=geo.attributes.position.count,arr=[];
                for(let i=0;i<n;i++)arr.push(r,g2,b2);
                geo.setAttribute('color',new THREE.Float32BufferAttribute(arr,3));return geo;};
            const dark=parts.map(p=>paint(p,.07,.07,.07));
            const glass=new THREE.BoxGeometry(w*.88,h*.22,l*(bus?.92:.42));
            glass.translate(0,.35+h+(bike?.4:h*.42),bus?0:-l*.06);
            if(!bike)dark.push(paint(glass,.49,.83,.99));
            if(!bus)dark.push(paint(geos.cab.clone(),.12,.16,.22));
            // R97: rodas + vidro + cabine numa só geometria (2 draw calls por carro, não 4).
            geos.dark=DriverGraphicsQuality.merge(dark);
        }
        const g=new THREE.Group();
        g.name='driver-vehicle-lod-proxy';
        g.add(new THREE.Mesh(geos.body,mats.body));
        const shared=this._proxyShared||(this._proxyShared={
            dark:new THREE.MeshLambertMaterial({color:0xffffff,vertexColors:true})});
        if(geos.dark)g.add(new THREE.Mesh(geos.dark,shared.dark));
        // Geometrias/materiais compartilhados: GPUResourceUtils não libera.
        g.userData.cc0SharedAsset=true;
        g.visible=false;
        vehicle.root.add(g);
        vehicle._lodProxy=g;
        return g;
    }
    static exempt(game,v){
        return v===game.playerCar||v.isTarget||
            v===game.policeDoorTransition?.vehicle||
            (game.vehicleMountTransition&&
                game.vehicleMountTransition.vehicle===v);
    }
    /** Junta BoxGeometries não indexadas/indexadas em uma BufferGeometry. */
    static merge(list){
        const pos=[],nor=[],col=[];let hasColor=false;
        for(const gq of list){
            const g2=gq.index?gq.toNonIndexed():gq;
            pos.push(...g2.attributes.position.array);
            nor.push(...g2.attributes.normal.array);
            const c=g2.attributes.color;
            if(c){hasColor=true;col.push(...c.array);}
            else for(let i=0;i<g2.attributes.position.count;i++)col.push(1,1,1);
        }
        const out=new THREE.BufferGeometry();
        out.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
        out.setAttribute('normal',new THREE.Float32BufferAttribute(nor,3));
        if(hasColor)out.setAttribute('color',new THREE.Float32BufferAttribute(col,3));
        return out;
    }
    /** level: 0 = completo, 1 = volume simples, 2 = oculto. */
    static setVehicleLevel(v,level){
        if(v._lodLevel===level)return;
        const tilt=v.chassisTilt;
        if(level===0){
            if(v._lodHidden)for(const c of v._lodHidden)c.visible=true;
            v._lodHidden=null;
            for(const w of v._lodWheels||[])w.visible=true;
            v._lodWheels=null;
            if(v._lodProxy)v._lodProxy.visible=false;
            if(v.root)v.root.visible=true;
        }else{
            if(!v._lodHidden){
                // Guardar exatamente o que estava visível para restaurar.
                v._lodHidden=tilt.children.filter(c=>c.visible&&
                    c!==v.lightsGroup&&c!==v.sirenAssembly);
                for(const c of v._lodHidden)c.visible=false;
                v._lodWheels=(v.wheels||[]).filter(w=>w.visible&&w.parent!==tilt);
                for(const w of v._lodWheels)w.visible=false;
            }
            if(level===1){
                this.proxyFor(v).visible=true;
                if(v.root)v.root.visible=true;
            }else{
                if(v._lodProxy)v._lodProxy.visible=false;
                if(v.root)v.root.visible=false;
            }
        }
        v._lodLevel=level;
    }
    /**
     * Atualização escalonada: cada carro é reavaliado a cada ~0,25 s,
     * distribuído entre quadros para não criar picos.
     */
    static updateVehicleLOD(game,now){
        const p=game?._graphicsQuality;
        if(!p||!game.camera||!Array.isArray(game.vehicles))return null;
        const cx=game.camera.position.x,cz=game.camera.position.z;
        // R97: com a resolução dinâmica no piso (GPU/CPU sufocados), a distância do LOD
        // completo encolhe 30%: mais carros viram volume simples (2 draw calls).
        const dyn=game._dynRes?.scale,pressure=(p.dynamic&&dyn!=null&&dyn<=p.minPixelRatio*1.05)?.7:1;
        const lodD=p.vehicleLod*pressure;
        const lod2=lodD*lodD,cull2=p.vehicleCull*p.vehicleCull;
        const counts=game._lodCounts||(game._lodCounts=[0,0,0]);
        let i=0;
        for(const v of game.vehicles){
            i++;
            if(!v||!v.root||!v.chassisTilt)continue;
            // GLB ainda carregando: chassis oculto de propósito; não mexer.
            if(!v.chassisTilt.visible&&v._lodLevel==null)continue;
            if(this.exempt(game,v)){
                if(v._lodLevel)this.setVehicleLevel(v,0);
                continue;
            }
            if(now<(v._lodCheckAt||0))continue;
            v._lodCheckAt=now+200+(i%7)*15;
            const dx=v.x-cx,dz=v.z-cz,d2=dx*dx+dz*dz;
            // Histerese de 8% para não alternar na fronteira.
            const cur=v._lodLevel||0;
            const k=cur>0?.92*.92:1;
            const level=d2>cull2*(cur===2?k:1)?2:d2>lod2*(cur>=1?k:1)?1:0;
            const prev=v._lodLevel||0;
            if(level!==prev){counts[prev]=Math.max(0,counts[prev]-1);counts[level]++;}
            this.setVehicleLevel(v,level);
        }
        return counts;
    }
    /** Chamado quando a malha do carro é reconstruída (troca de GLB). */
    static invalidate(v){
        if(!v)return;
        v._lodHidden=null;v._lodWheels=null;v._lodLevel=0;v._lodCheckAt=0;
        if(v._lodProxy)v._lodProxy.visible=false;
        if(v.root)v.root.visible=true;
    }

    /** Liga o menu do HTML, se existir. */
    static bindMenu(game){
        if(typeof document==='undefined')return;
        const sel=document.getElementById('driver-graphics-preset');
        if(!sel||sel._driverBound)return;
        sel._driverBound=true;
        sel.value=this.current?.id||'medio';
        sel.addEventListener('change',()=>{
            const g=game||window.DriverGame;
            this.apply(g,sel.value,true);
            let note=document.getElementById('driver-graphics-note');
            if(!note){note=document.createElement('small');note.id='driver-graphics-note';
                note.style.cssText='display:block;color:#fbbf24;margin-top:2px';
                sel.parentElement?.appendChild(note);}
            note.textContent=g?._graphicsNeedsReload?
                'Aplicado. O antisserrilhado muda ao recarregar a página.':'Aplicado.';
        });
    }
}
if(typeof window!=='undefined')window.DriverGraphicsQuality=DriverGraphicsQuality;
