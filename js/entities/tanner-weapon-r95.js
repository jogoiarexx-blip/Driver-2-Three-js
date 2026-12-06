/**
 * R95 — Arma do Tanner a pé: sacar (B), atirar (botão esquerdo do mouse ou U;
 * gatilho direito no controle), recarregar (Z, ou automático) e guardar (B).
 *
 * Regras de segurança do jogo:
 *  - só a pé; entrar em veículo ou em estabelecimento guarda a arma;
 *  - disparar na rua gera procurado (felony) — a polícia reage pelo sistema existente;
 *  - não altera save, campanha nem economia (munição é só da sessão).
 * Visual: pistola de baixo polígono no coldre (quadril) ou na mão direita.
 */
class DriverTannerWeaponR95 {
    static MAG=12;
    static RESERVE=60;
    static COOLDOWN=.28;
    static DRAW_TIME=.35;
    static RELOAD_TIME=1.1;
    static RANGE=45;

    constructor(game){
        this.game=game;
        this.drawn=false;
        this.mag=DriverTannerWeaponR95.MAG;
        this.reserve=DriverTannerWeaponR95.RESERVE;
        this.cooldown=0;this.reloadLeft=0;this.drawLeft=0;
        this.flash=0;this.tracers=[];this.mesh=null;this.parentKey=null;
        this.pose=0;                 // 0 = braço relaxado, 1 = mirando
        this.shots=0;this.hudEl=null;
    }
    // ------------------------------------------------------------ modelo
    static buildPistol(){
        const g=new THREE.Group();g.name='tanner-pistol-r95';
        const mat=c=>new THREE.MeshLambertMaterial({color:c});
        const slide=new THREE.Mesh(new THREE.BoxGeometry(.05,.07,.26),mat(0x27272a));
        slide.position.set(0,.04,.1);
        const grip=new THREE.Mesh(new THREE.BoxGeometry(.045,.13,.07),mat(0x3f2d1d));
        grip.position.set(0,-.04,0);grip.rotation.x=.2;
        const barrel=new THREE.Mesh(new THREE.BoxGeometry(.025,.025,.06),mat(0x111827));
        barrel.position.set(0,.04,.25);
        g.add(slide,grip,barrel);
        return g;
    }
    handBone(){
        const rig=this.game.tanner?.vehicleBoneRig;
        return rig?.found?.rightHand?.node||null;
    }
    attach(){
        const T=this.game.tanner;if(!T?.group||typeof THREE==='undefined')return;
        if(!this.mesh)this.mesh=DriverTannerWeaponR95.buildPistol();
        const hand=this.drawn?this.handBone():null;
        const key=this.drawn?(hand?'hand':'hip-drawn'):'hip';
        if(key===this.parentKey&&this.mesh.parent)return;
        this.mesh.parent?.remove(this.mesh);
        if(key==='hand'){
            hand.add(this.mesh);this.mesh.position.set(0,.06,.04);
            this.mesh.rotation.set(Math.PI/2,0,0);this.mesh.scale.setScalar(1/(T.playerModel?.scale?.x||1));
        }else{
            T.group.add(this.mesh);this.mesh.scale.setScalar(1);
            this.mesh.rotation.set(0,0,0);
            if(key==='hip'){this.mesh.position.set(.3,.78,-.05);this.mesh.rotation.set(-.2,0,.15);}
            else this.mesh.position.set(.28,1.2,.35);
        }
        this.parentKey=key;
    }
    // ------------------------------------------------------------- ações
    canDraw(){
        const g=this.game;
        return g.mode==='on_foot'&&!g.interiorPlace&&!g.vehicleMountTransition&&
            !g.policeDoorTransition&&!g.isPaused&&!g.loadingActive&&
            !g.tanner?.isSwimming&&!g.tanner?.onMotorcycle;
    }
    toggle(){
        const g=this.game;
        if(this.drawn){this.holster();return true;}
        if(!this.canDraw()){
            if(g.interiorPlace)g.openWorld?.toast?.('Guarde a arma: não é permitido sacar aqui dentro.');
            return false;
        }
        this.drawn=true;this.drawLeft=DriverTannerWeaponR95.DRAW_TIME;
        g.audio?.playGunDraw?.(false);this.attach();this.updateHud();
        return true;
    }
    holster(silent=false){
        if(!this.drawn)return;
        this.drawn=false;this.reloadLeft=0;
        if(!silent)this.game.audio?.playGunDraw?.(true);
        this.attach();this.updateHud();
    }
    reload(){
        const W=DriverTannerWeaponR95;
        if(!this.drawn||this.reloadLeft>0||this.mag>=W.MAG||this.reserve<=0)return false;
        this.reloadLeft=W.RELOAD_TIME;this.game.audio?.playGunReload?.();
        this.updateHud();return true;
    }
    fire(){
        const g=this.game,W=DriverTannerWeaponR95;
        if(!this.drawn||this.drawLeft>0||this.reloadLeft>0||this.cooldown>0)return false;
        if(g.mode!=='on_foot')return false;
        if(this.mag<=0){
            g.audio?.playGunDryFire?.();this.cooldown=.3;
            if(!this.reload())g.showGarageStatus?.('SEM MUNIÇÃO');
            return false;
        }
        this.mag--;this.shots++;this.cooldown=W.COOLDOWN;this.flash=.06;
        g.audio?.playGunshot?.(false);
        const T=g.tanner,pos=T.group.position,h=T.heading||0;
        const dx=Math.sin(h),dz=Math.cos(h);
        const sx=pos.x+dx*.5,sz=pos.z+dz*.5,sy=1.25;
        // Alcance até a primeira parede (caixas de prédio).
        let range=W.RANGE;
        for(let d=1;d<=W.RANGE;d+=1){
            const x=sx+dx*d,z=sz+dz*d;
            if(g.city?.isPointBlocked?.(x,z,.15,0)){range=d;break;}
        }
        this.tracer(sx,sy,sz,sx+dx*range,sy,sz+dz*range,range<W.RANGE);
        // Disparo em público gera procurado; a polícia reage pelas regras existentes.
        g.felony=Math.min(100,(g.felony||0)+(g.missionActive?4:9));
        for(const p of g.pedManager?.pedestrians||[]){
            const m=p.mesh||p.group;if(!m)continue;
            const px=m.position.x-sx,pz=m.position.z-sz;
            const along=px*dx+pz*dz,side=Math.abs(px*dz-pz*dx);
            if(along>0&&along<range&&side<1.0){p.alarmed=true;p.dodgeSide=px*dz-pz*dx>0?1:-1;
                g.audio?.playGunHit?.();g.felony=Math.min(100,g.felony+6);break;}
        }
        if(this.mag===0&&this.reserve>0)setTimeout(()=>{try{this.reload()}catch(_){}},350);
        this.updateHud();
        return true;
    }
    /** R97: traçantes e faíscas vêm de um pool fixo (sem alocar malhas por tiro). */
    poolGet(kind){
        const W=DriverTannerWeaponR95,g=this.game;
        const pool=this._pool||(this._pool={tracer:[],spark:[]});
        let m=pool[kind].find(o=>!o.visible);
        if(!m){
            if(kind==='tracer'){
                W.tracerGeo=W.tracerGeo||new THREE.BoxGeometry(.03,.03,1);
                W.tracerMat=W.tracerMat||new THREE.MeshBasicMaterial({color:0xfde68a});
                m=new THREE.Mesh(W.tracerGeo,W.tracerMat);
            }else{
                W.sparkGeo=W.sparkGeo||new THREE.SphereGeometry(.12,6,4);
                W.sparkMat=W.sparkMat||new THREE.MeshBasicMaterial({color:0xfbbf24});
                m=new THREE.Mesh(W.sparkGeo,W.sparkMat);
            }
            m.frustumCulled=false;m.userData.cc0SharedAsset=true;
            if(pool[kind].length>=12)return null;
            pool[kind].push(m);g.scene.add(m);
        }
        return m;
    }
    tracer(x0,y0,z0,x1,y1,z1,hitWall){
        const g=this.game;if(!g.scene||typeof THREE==='undefined')return;
        const len=Math.hypot(x1-x0,z1-z0);
        const m=this.poolGet('tracer');
        if(m){m.scale.set(1,1,len);m.position.set((x0+x1)/2,y0,(z0+z1)/2);
            m.rotation.set(0,Math.atan2(x1-x0,z1-z0),0);m.visible=true;
            this.tracers.push({m,life:.07});}
        if(hitWall){
            const s=this.poolGet('spark');
            if(s){s.scale.set(1,1,1);s.position.set(x1,y1,z1);s.rotation.set(0,0,0);s.visible=true;
                this.tracers.push({m:s,life:.12});}
        }
    }
    // -------------------------------------------------------------- quadro
    update(dt){
        const g=this.game,W=DriverTannerWeaponR95;
        // Nunca armado fora do modo a pé / dentro de locais.
        if(this.drawn&&!this.canDraw())this.holster(true);
        if(this.cooldown>0)this.cooldown-=dt;
        if(this.drawLeft>0)this.drawLeft-=dt;
        if(this.reloadLeft>0){
            this.reloadLeft-=dt;
            if(this.reloadLeft<=0){
                const take=Math.min(W.MAG-this.mag,this.reserve);
                this.mag+=take;this.reserve-=take;this.updateHud();
            }
        }
        const Tn=g.tanner;
        if(Tn&&!Tn._r96Hooks){Tn._r96Hooks=true;
            Tn.onJump=()=>g.audio?.playFootstep?.(g.interiorPlace?'indoor':'concrete',true);
            Tn.onLand=()=>g.audio?.playFootstep?.(g.interiorPlace?'indoor':'concrete',true);}
        this.footsteps(dt);
        // Gatilho mantido (mouse / U / RT) = tiro automático lento.
        if(this.drawn&&g.input?.fire)this.fire();
        if(this.flash>0)this.flash-=dt;
        for(let i=this.tracers.length-1;i>=0;i--){
            const t=this.tracers[i];t.life-=dt;
            if(t.life<=0){t.m.visible=false;this.tracers.splice(i,1);}
        }
        // Pose do braço (depois do mixer): sobe ao sacar, desce ao guardar.
        const target=this.drawn?1:0;
        this.pose+=(target-this.pose)*Math.min(1,dt*10);
        this.applyPose();
        if(this.mesh&&!this.mesh.parent)this.attach();
        if(this.drawn&&this.parentKey!=='hand'&&this.handBone())this.attach();
    }
    /** Passos de Tanner: cadência por distância, som diferente dentro dos locais. */
    footsteps(dt){
        const g=this.game,T=g.tanner;
        if(g.mode!=='on_foot'||!T?.group){this._lp=null;return;}
        const p=T.group.position;
        if(this._lp){
            const d=Math.hypot(p.x-this._lp.x,p.z-this._lp.z);
            if(d<2.5&&!T.isSwimming){            // ignora teleportes
                this._walked=(this._walked||0)+d;
                const stride=g.input?.sprint?2.1:1.5;
                if(this._walked>=stride){
                    this._walked=0;
                    g.audio?.playFootstep?.(g.interiorPlace?'indoor':'concrete',!!g.input?.sprint);
                }
            }
        }
        this._lp={x:p.x,z:p.z};
    }
    /**
     * Mira em espaço de mundo (independe dos eixos locais do esqueleto Mixamo):
     * o braço direito aponta para a frente do Tanner, o antebraço acompanha e a
     * pistola fica alinhada com a direção do tiro.
     */
    applyPose(){
        const T=this.game.tanner,rig=T?.vehicleBoneRig?.found;
        if(!rig||this.pose<.02||typeof THREE==='undefined')return;
        const arm=rig.rightArm?.node,fore=rig.rightForeArm?.node,hand=rig.rightHand?.node;
        if(!arm||!fore||!hand)return;
        const k=Math.min(1,this.pose);
        const C=DriverTannerWeaponR95._c||(DriverTannerWeaponR95._c={
            pa:new THREE.Vector3(),pf:new THREE.Vector3(),ph:new THREE.Vector3(),
            d0:new THREE.Vector3(),d1:new THREE.Vector3(),q:new THREE.Quaternion(),
            w:new THREE.Quaternion(),pq:new THREE.Quaternion(),t:new THREE.Quaternion()});
        const h=T.heading||0;
        T.group.updateMatrixWorld(true);
        const aim=new THREE.Vector3(Math.sin(h),.12,Math.cos(h)).normalize();
        const rotateToward=(bone,childPos,target)=>{
            bone.getWorldPosition(C.pa);
            C.d0.copy(childPos).sub(C.pa).normalize();
            C.q.setFromUnitVectors(C.d0,target);
            C.t.identity().slerp(C.q,k);                        // fração k da rotação
            bone.getWorldQuaternion(C.w);
            C.w.premultiply(C.t);                              // nova orientação no mundo
            if(bone.parent){bone.parent.getWorldQuaternion(C.pq);C.pq.invert();C.w.premultiply(C.pq);}
            bone.quaternion.copy(C.w);
            bone.updateMatrixWorld(true);
        };
        fore.getWorldPosition(C.pf);
        rotateToward(arm,C.pf.clone(),aim);                    // braço → frente
        hand.getWorldPosition(C.ph);
        rotateToward(fore,C.ph.clone(),aim);                   // antebraço → frente
        // Pistola: cano (+z local) alinhado à direção do tiro.
        if(this.mesh&&this.parentKey==='hand'){
            hand.getWorldQuaternion(C.w);C.w.invert();
            C.q.setFromUnitVectors(new THREE.Vector3(0,0,1),new THREE.Vector3(aim.x,0,aim.z).normalize());
            C.w.multiply(C.q);
            this.mesh.quaternion.copy(C.w);
            this.mesh.position.set(0,0,0);
            // Empunhadura: desloca o modelo para a palma (em coordenadas do mundo → local).
            const off=new THREE.Vector3(0,.0,.07).applyQuaternion(C.w);
            this.mesh.position.copy(off);
        }
    }
    // ---------------------------------------------------------------- HUD
    updateHud(){
        if(typeof document==='undefined')return;
        if(!this.hudEl){
            const el=document.createElement('div');el.id='hud-r95-weapon';
            el.style.cssText='position:fixed;right:14px;bottom:54px;z-index:40;padding:5px 10px;'+
                'border-radius:8px;background:rgba(15,23,42,.8);color:#f8fafc;font:700 14px sans-serif;'+
                'border:1px solid rgba(250,204,21,.5);pointer-events:none;display:none';
            document.body.appendChild(el);this.hudEl=el;
        }
        const el=this.hudEl;
        el.style.display=this.drawn?'block':'none';
        el.textContent='🔫 '+this.mag+' / '+this.reserve+(this.reloadLeft>0?'  recarregando…':'')+
            '   [B guarda • Z recarrega]';
    }
}
if(typeof window!=='undefined')window.DriverTannerWeaponR95=DriverTannerWeaponR95;
if(typeof module!=='undefined'&&module.exports)module.exports=DriverTannerWeaponR95;
