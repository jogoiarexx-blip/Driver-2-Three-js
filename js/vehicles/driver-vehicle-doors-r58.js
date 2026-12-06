/**
 * R58 — low-cost car door hinges for native procedural Driver vehicles.
 * Not used for GLB imports with their own authored hinges or motorcycle.
 * Everything is chassis-local; vehicle collision shapes never change.
 */
class DriverVehicleDoorsR58 {
    static clamp(t){return Math.max(0,Math.min(1,Number(t)||0));}
    static smooth(t){t=this.clamp(t);return t*t*(3-2*t);}
    static attach(vehicle,paint,glass){
        if(!vehicle?.chassisTilt||vehicle.bodyStyle==='motorcycle' ||
           vehicle.bodyStyle==='bus'||vehicle.bodyStyle==='truck' ||
           typeof THREE==='undefined')return null;
        const left=new THREE.Group(),right=new THREE.Group();
        const dark=new THREE.MeshLambertMaterial({color:0x141a20});
        const metal=new THREE.MeshLambertMaterial({color:0xb8bec5});
        const pieces={};
        for(const side of [-1,1]){
            const hinge=side<0?left:right;
            hinge.name=side<0?'driver-door-left-hinge-r58':
                'driver-door-right-hinge-r58';
            hinge.position.set(side*1.22,0,.78);
            const panel=new THREE.Mesh(
                new THREE.BoxGeometry(.075,.69,1.25),paint);
            panel.position.set(side*.025,.77,-.625);
            panel.name=side<0?'driver-door-left-panel-r58':
                'driver-door-right-panel-r58';
            panel.castShadow=true;
            const window=new THREE.Mesh(
                new THREE.BoxGeometry(.042,.40,1.13),glass);
            window.position.set(side*.026,1.31,-.625);
            // Handles are separate details attached to the swinging panel.
            const handle=new THREE.Mesh(
                new THREE.BoxGeometry(.08,.055,.21),metal);
            handle.position.set(side*.078,1.00,-.87);
            hinge.add(panel,window,handle);
            const cavity=new THREE.Mesh(
                new THREE.BoxGeometry(.035,1.05,1.20),dark);
            cavity.position.set(side*1.225,1.04,.15);
            cavity.name='driver-door-interior-r58';
            cavity.visible=false;
            vehicle.chassisTilt.add(cavity,hinge);
            pieces[side]={hinge,cavity};
        }
        vehicle.entryDoorsR58={pieces,openSide:0,amount:0};
        return vehicle.entryDoorsR58;
    }
    /**
     * R92: portas para QUALQUER veículo de quatro rodas (GLB incluso), com
     * medidas derivadas da caixa do modelo. Fechada, a porta fica invisível
     * (o GLB já tem a porta desenhada); aberta, mostra o painel, o vidro e o
     * vão escuro. Ônibus usa porta de correr; os demais, dobradiça.
     * dims: {halfW,halfL,height,y0}
     */
    static attachSized(vehicle,paintColor,dims){
        if(!vehicle?.chassisTilt||vehicle.bodyStyle==='motorcycle'||
           typeof THREE==='undefined'||!dims)return null;
        this.detach(vehicle);
        const slide=vehicle.bodyStyle==='bus';
        const paint=new THREE.MeshLambertMaterial({color:paintColor});
        const glass=new THREE.MeshLambertMaterial({color:0x1d2b38,
            transparent:true,opacity:.82});
        const dark=new THREE.MeshLambertMaterial({color:0x10151a});
        const metal=new THREE.MeshLambertMaterial({color:0xb8bec5});
        const {halfW,halfL,height,y0}=dims;
        const len=Math.max(.9,halfL*2*(slide?.16:.24));
        const doorH=height*(slide?.62:.34),baseY=y0+height*(slide?.12:.20);
        const hingeZ=halfL*(slide?.72:.30);
        const pieces={};
        for(const side of [-1,1]){
            const hinge=new THREE.Group();
            hinge.name='driver-door-'+(side<0?'left':'right')+'-hinge-r92';
            hinge.position.set(side*(halfW+.01),0,hingeZ);
            const panel=new THREE.Mesh(new THREE.BoxGeometry(.075,doorH,len),paint);
            panel.position.set(side*.025,baseY+doorH/2,-len/2);
            const win=new THREE.Mesh(new THREE.BoxGeometry(.042,doorH*.55,len*.9),glass);
            win.position.set(side*.026,baseY+doorH*.78,-len/2);
            const handle=new THREE.Mesh(new THREE.BoxGeometry(.08,.055,.21),metal);
            handle.position.set(side*.078,baseY+doorH*.62,-len*.72);
            hinge.add(panel,win,handle);
            hinge.visible=false;
            const cavity=new THREE.Mesh(new THREE.BoxGeometry(.035,doorH*1.25,len),dark);
            cavity.position.set(side*(halfW+.012),baseY+doorH*.62,hingeZ-len/2);
            cavity.name='driver-door-interior-r92';
            cavity.visible=false;
            vehicle.chassisTilt.add(cavity,hinge);
            pieces[side]={hinge,cavity,baseZ:hingeZ};
        }
        vehicle.entryDoorsR58={pieces,openSide:0,amount:0,generic:true,slide,len};
        return vehicle.entryDoorsR58;
    }
    /**
     * Cor aproximada da lataria de um GLB: média das cores (material x
     * textura) ponderada por triângulos, ignorando pixels quase pretos
     * (vidro/pneus) e transparentes. Cai na cor do veículo se falhar.
     */
    static estimatePaint(model,fallback){
        try{
            if(typeof document==='undefined'||!model?.traverse)return fallback;
            let r=0,g=0,b=0,w=0;
            const canvas=document.createElement('canvas');canvas.width=canvas.height=24;
            const ctx=canvas.getContext('2d',{willReadFrequently:true});
            model.traverse(o=>{
                if(!o.isMesh||!o.material)return;
                const m=Array.isArray(o.material)?o.material[0]:o.material;
                const n=(o.geometry?.index?.count||o.geometry?.attributes?.position?.count||0)/3;
                if(!n||m.transparent&&m.opacity<.5)return;
                const c=m.color||{r:1,g:1,b:1};
                const img=m.map?.image;
                if(img&&(img.width||img.naturalWidth)){
                    ctx.clearRect(0,0,24,24);ctx.drawImage(img,0,0,24,24);
                    const d=ctx.getImageData(0,0,24,24).data;
                    let pr=0,pg=0,pb=0,pn=0;
                    for(let i=0;i<d.length;i+=4){
                        if(d[i+3]<200||d[i]+d[i+1]+d[i+2]<60)continue;
                        pr+=d[i];pg+=d[i+1];pb+=d[i+2];pn++;
                    }
                    if(!pn)return;
                    r+=c.r*pr/pn/255*n;g+=c.g*pg/pn/255*n;b+=c.b*pb/pn/255*n;w+=n;
                }else{r+=c.r*n;g+=c.g*n;b+=c.b*n;w+=n}
            });
            if(!w)return fallback;
            const to=v=>Math.max(0,Math.min(255,Math.round(v/w*255)));
            return (to(r)<<16)|(to(g)<<8)|to(b);
        }catch(_){return fallback}
    }
    static detach(vehicle){
        const d=vehicle?.entryDoorsR58;
        if(!d?.generic)return;
        for(const side of [-1,1]){
            const p=d.pieces[side];if(!p)continue;
            for(const o of [p.hinge,p.cavity]){
                o.parent?.remove(o);
                o.traverse?.(m=>{m.geometry?.dispose?.()});
            }
        }
        vehicle.entryDoorsR58=null;
    }
    static set(vehicle,side,amount){
        const doors=vehicle?.entryDoorsR58;
        if(!doors)return false;
        const chosen=side===1?1:-1,opening=this.clamp(amount);
        doors.amount=opening;doors.openSide=opening>0?chosen:0;
        for(const s of [-1,1]){
            const piece=doors.pieces[s];
            if(!piece)continue;
            const a=s===chosen?opening:0;
            // Local -Z panel swings outward from the front door jamb.
            // Keep closed and inactive hinges at +0 (not signed -0).
            if(doors.generic){
                piece.hinge.visible=a>.02;
                if(doors.slide){
                    // Porta de ônibus: abre deslizando para trás, sem balançar.
                    piece.hinge.rotation.y=0;
                    piece.hinge.position.z=piece.baseZ-a*doors.len*.9;
                    piece.cavity.visible=a>.04;
                    continue;
                }
            }
            piece.hinge.rotation.y=a>0 ? -s*1.12*a : 0;
            piece.cavity.visible=a>.04;
        }
        return true;
    }
    static transition(vehicle,side,kind,t){
        if(!vehicle?.entryDoorsR58)return false;
        const p=this.clamp(t);
        // Early opening; leave clear doorway while knees and torso cross.
        const opening=this.smooth(p/.27);
        const closing=1-this.smooth((p-.78)/.22);
        return this.set(vehicle,side,Math.min(opening,closing));
    }
    static close(vehicle){return this.set(vehicle,-1,0);}
}
if(typeof module!=='undefined'&&module.exports)
    module.exports=DriverVehicleDoorsR58;
