/**
 * R92 — fachadas para prédios que eram caixas lisas.
 * Mesma pegada e mesma altura (colisões intactas): só troca UV/material da
 * caixa por uma fachada com janelas e adiciona cornija + equipamentos de
 * telhado. Texturas e materiais são compartilhados (cache por estilo/cor).
 */
class DriverBuildingFacadeR92 {
    static night={value:0};
    static TILE_W=3.6;
    static TILE_H=3.8;
    static STYLES={
        curtain:{wall:'#c9d1d6',glass:['#1f2d38','#2a3b48'],lit:'#a9c4d4',frame:'#aab4ba',bayRatio:.78,floorRatio:.64},
        office:{wall:'#e4dfd6',glass:['#28323a','#33414b'],lit:'#f3d88d',frame:'#ffffff',bayRatio:.50,floorRatio:.52},
        brick:{wall:'#e8d9cf',glass:['#26303a','#303d48'],lit:'#f1cf86',frame:'#f6efe6',bayRatio:.46,floorRatio:.56},
        stone:{wall:'#efe9db',glass:['#2b3640','#37444f'],lit:'#f0d28a',frame:'#fff8ea',bayRatio:.38,floorRatio:.60}
    };
    static cache={tex:new Map(),mat:new Map(),geo:new Map()};

    /** Pura (testável): escala o atributo UV de uma BoxGeometry(w,h,d). */
    static scaleBoxUV(uv,w,h,d,tw=this.TILE_W,th=this.TILE_H){
        // Ordem de faces da BoxGeometry: +x,-x,+y,-y,+z,-z (4 vértices cada).
        for(let face=0;face<6;face++){
            let su,sv;
            if(face<2){su=d/tw;sv=h/th}
            else if(face<4){su=w/tw;sv=d/tw}
            else{su=w/tw;sv=h/th}
            for(let k=0;k<4;k++){
                const i=(face*4+k)*2;
                uv[i]*=su;uv[i+1]*=sv;
            }
        }
        return uv;
    }
    static pick(seed,n){
        let s=(seed*2654435761)>>>0;s^=s>>>15;s=Math.imul(s,2246822519)>>>0;
        return (s>>>0)%n;
    }
    static texture(style){
        const key=style;
        if(this.cache.tex.has(key))return this.cache.tex.get(key);
        if(typeof document==='undefined'||typeof THREE==='undefined')return null;
        const st=this.STYLES[style]||this.STYLES.office;
        const c=document.createElement('canvas');c.width=256;c.height=128;
        const x=c.getContext('2d');
        // Dois vãos por textura (um escuro, um aceso) quebram a repetição.
        x.fillStyle=st.wall;x.fillRect(0,0,256,128);
        if(style==='brick'){
            x.fillStyle='rgba(88,44,26,.12)';
            for(let row=0;row<16;row++){
                x.fillRect(0,row*8,256,1);
                for(let col=0;col<8;col++)x.fillRect(col*32+(row%2)*16,row*8,1,8);
            }
        }
        for(let bay=0;bay<2;bay++){
            const ox=bay*128,ww=128*st.bayRatio,wh=128*st.floorRatio;
            const wx=ox+(128-ww)/2,wy=128*(1-st.floorRatio)/2-3;
            x.fillStyle=st.frame;x.fillRect(wx-3,wy-3,ww+6,wh+6);
            const g=x.createLinearGradient(0,wy,0,wy+wh);
            const lit=bay===1;
            g.addColorStop(0,lit?st.lit:st.glass[1]);
            g.addColorStop(1,lit?'#caa862':st.glass[0]);
            x.fillStyle=g;x.fillRect(wx,wy,ww,wh);
            // A máscara de luz usa o alfa da própria janela, sem outro mapa.
            if(lit){
                x.globalCompositeOperation='destination-out';
                x.fillStyle='rgba(0,0,0,.65)';
                x.fillRect(wx,wy,ww,wh);
                x.globalCompositeOperation='source-over';
            }
            x.fillStyle='rgba(12,22,32,.36)';
            x.fillRect(wx,wy,ww,5);
            x.fillRect(wx,wy,3,wh);
            x.fillRect(wx,wy+wh*.32,ww,2);
            if(style==='curtain'||style==='office'){
                x.fillStyle='rgba(255,255,255,.35)';  // montante central
                x.fillRect(wx+ww/2-1,wy,2,wh);
            }
            x.fillStyle='rgba(0,0,0,.18)';          // peitoril
            x.fillRect(wx-3,wy+wh+3,ww+6,4);
        }
        x.fillStyle='rgba(0,0,0,.12)';x.fillRect(0,126,256,2); // junta de laje
        // Amostra neutra para teto/base no mesmo lote das paredes.
        x.fillStyle=st.wall;x.fillRect(4,4,8,8);
        // Andares alternados evitam colunas idênticas de luzes.
        const paired=document.createElement('canvas');
        paired.width=paired.height=256;
        const rows=paired.getContext('2d');
        rows.drawImage(c,0,128);
        rows.drawImage(c,-128,0);
        rows.drawImage(c,128,0);
        const t=new THREE.CanvasTexture(paired);
        t.wrapS=t.wrapT=THREE.RepeatWrapping;
        if(THREE.sRGBEncoding)t.encoding=THREE.sRGBEncoding;
        t.anisotropy=4;
        this.cache.tex.set(key,t);
        return t;
    }
    static materials(style,tint){
        const key=style+':'+(tint>>>0).toString(16);
        if(this.cache.mat.has(key))return this.cache.mat.get(key);
        const map=this.texture(style);
        const c=new THREE.Color(tint);
        // Texturas são claras: multiplicar pela cor original preserva o tom do prédio.
        c.offsetHSL(0,0,.14);
        const side=new THREE.MeshLambertMaterial({color:c,map,vertexColors:true});
        side.onBeforeCompile=shader=>{
            shader.uniforms.driverNight=this.night;
            shader.fragmentShader='uniform float driverNight;\n'+shader.fragmentShader.replace(
                '#include <map_fragment>',`#include <map_fragment>
                totalEmissiveRadiance += vec3(.86,.57,.28) * driverNight * (1. - diffuseColor.a);
                diffuseColor.a = 1.;`);
        };
        const set={side};
        this.cache.mat.set(key,set);
        return set;
    }
    /** Cornija + equipamentos de telhado (compartilha geometria/material). */
    static crown(mesh,w,h,d,seed,batch=false){
        const g=this.cache.geo;
        const box=(k,a,b,c)=>{
            if(!g.has(k))g.set(k,new THREE.BoxGeometry(a,b,c));return g.get(k)};
        const trim=this.cache.mat.get('trim')||
            (this.cache.mat.set('trim',new THREE.MeshLambertMaterial({color:0xb9b2a6})),this.cache.mat.get('trim'));
        const dark=this.cache.mat.get('unit')||
            (this.cache.mat.set('unit',new THREE.MeshLambertMaterial({color:0x6b7178})),this.cache.mat.get('unit'));
        const parts=new THREE.Group();parts.name='r92-crown';
        const corn=new THREE.Mesh(box('cornice',1,.55,1),trim);
        corn.scale.set(w+.7,1,d+.7);corn.position.y=h/2+.1;
        parts.add(corn);
        if(w>5&&d>5){
            const k=this.pick(seed,3);
            const unit=new THREE.Mesh(box('unit',1,1,1),dark);
            unit.scale.set(Math.min(w*.32,4.2),1.5+k*.5,Math.min(d*.32,4.2));
            unit.position.set((k-1)*w*.18,h/2+.6+unit.scale.y/2,(1-k)*d*.14);
            parts.add(unit);
            if(h>16){
                const tank=new THREE.Mesh(box('tank',1,1,1),trim);
                tank.scale.set(1.6,2.4,1.6);
                tank.position.set(-w*.25,h/2+1.2,d*.22);
                parts.add(tank);
            }
        }
        mesh.add(parts);
        if(batch&&typeof DriverSectorInstances!=='undefined')parts.userData.staticCrown=true;
        else this.mergeByMaterial(parts);
    }
    /** Only called by builders whose roofs are permanently attached to this group. */
    static batchCrowns(root){
        if(typeof DriverSectorInstances==='undefined')return;
        const crowns=[];
        root.traverse(node=>{if(node.userData.staticCrown&&node.children.length)crowns.push(node);});
        if(!crowns.length)return;
        root.updateMatrixWorld(true);
        const inverse=new THREE.Matrix4().copy(root.matrixWorld).invert();
        const batch=new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1),
            new THREE.MeshLambertMaterial({color:0xffffff}),
            crowns.reduce((count,crown)=>count+crown.children.length,0));
        batch.name='r92-sector-crowns';
        const local=new THREE.Matrix4(),size=new THREE.Vector3();
        let index=0;
        for(const crown of crowns){
            for(const part of crown.children){
                const {width,height,depth}=part.geometry.parameters;
                local.multiplyMatrices(inverse,part.matrixWorld).scale(size.set(width,height,depth));
                batch.setMatrixAt(index,local);
                batch.setColorAt(index++,part.material.color);
            }
            crown.clear();
        }
        DriverSectorInstances.add(root,batch,160);
    }
    /** Funde as Mesh filhas de `root` por material (transformações assadas). */
    static mergeByMaterial(root){
        if(typeof THREE==='undefined'||!root?.traverse)return 0;
        root.updateMatrixWorld(true);
        const inv=new THREE.Matrix4().copy(root.matrixWorld).invert();
        const buckets=new Map(),list=[];let removed=0;
        root.traverse(o=>{if(o!==root&&o.isMesh&&o.geometry?.attributes?.position&&!Array.isArray(o.material))list.push(o);});
        if(list.length<2)return 0;
        for(const m of list){
            let b=buckets.get(m.material.uuid);
            if(!b){b={material:m.material,pos:[],nor:[],uv:[],idx:[],base:0};buckets.set(m.material.uuid,b);}
            const mat=new THREE.Matrix4().multiplyMatrices(inv,m.matrixWorld);
            const nm=new THREE.Matrix3().getNormalMatrix(mat);
            const P=m.geometry.attributes.position,N=m.geometry.attributes.normal,U=m.geometry.attributes.uv;
            const v=new THREE.Vector3();
            for(let i=0;i<P.count;i++){
                v.fromBufferAttribute(P,i).applyMatrix4(mat);b.pos.push(v.x,v.y,v.z);
                if(N){v.fromBufferAttribute(N,i).applyMatrix3(nm).normalize();b.nor.push(v.x,v.y,v.z);}else b.nor.push(0,1,0);
                if(U)b.uv.push(U.getX(i),U.getY(i));else b.uv.push(0,0);
            }
            const ix=m.geometry.index;
            if(ix)for(let i=0;i<ix.count;i++)b.idx.push(ix.getX(i)+b.base);
            else for(let i=0;i<P.count;i++)b.idx.push(i+b.base);
            b.base+=P.count;m.parent?.remove(m);removed++;
        }
        for(const b of buckets.values()){
            const geo=new THREE.BufferGeometry();
            geo.setAttribute('position',new THREE.Float32BufferAttribute(b.pos,3));
            geo.setAttribute('normal',new THREE.Float32BufferAttribute(b.nor,3));
            geo.setAttribute('uv',new THREE.Float32BufferAttribute(b.uv,2));
            geo.setIndex(b.idx);
            root.add(new THREE.Mesh(geo,b.material));
        }
        return removed;
    }
    /**
     * Veste uma Mesh(BoxGeometry) existente. Retorna true se aplicado.
     * Nunca altera posição, escala, bounding box nem city.buildingBoxes.
     */
    static dress(mesh,opts={}){
        if(!mesh?.geometry||mesh.geometry.type!=='BoxGeometry'||mesh.userData.facadeR92)return false;
        if(typeof THREE==='undefined')return false;
        const p=mesh.geometry.parameters;
        const {width:w,height:h,depth:d}=p;
        if(!(w>3&&d>3&&h>5))return false;
        const original=Array.isArray(mesh.material)?mesh.material[0]:mesh.material;
        const tint=opts.tint??original?.color?.getHex?.()??0x888888;
        const style=opts.style||(h>40?'curtain':h>22?'office':(opts.seed||0)%2?'brick':'stone');
        const set=this.materials(style,tint);
        if(!set.side.map)return false;
        const uv=mesh.geometry.attributes.uv;
        const g=mesh.geometry;
        if(!g.userData.driverFacadeUV){
            // Um número inteiro de andares evita cortar janelas na cornija.
            this.scaleBoxUV(uv.array,w,h,d,this.TILE_W,2*h/Math.max(1,Math.round(h/this.TILE_H)));
            const tones=new Uint8Array(uv.count*3);
            for(let i=0;i<uv.count;i++){
                const cap=i>=8&&i<16;
                if(cap)uv.setXY(i,8/256,1-8/256);
                const tone=cap?135:g.attributes.position.getY(i)>0?255:193;
                tones.fill(tone,i*3,i*3+3);
            }
            uv.needsUpdate=true;
            g.setAttribute('color',new THREE.Uint8BufferAttribute(tones,3,true));
            g.clearGroups();
            g.addGroup(0,g.index.count,0);
            g.userData.driverFacadeUV=true;
        }
        mesh.material=[set.side];
        if(opts.crown!==false)this.crown(mesh,w,h,d,opts.seed||0,opts.batchCrown);
        mesh.userData.facadeR92=style;
        return true;
    }
    /** Cria um volume novo já vestido (torres de marcos). */
    static tower(parent,x,y,z,w,h,d,tint,style='curtain',name='r92-tower'){
        if(typeof THREE==='undefined'||![x,y,z,w,h,d].every(Number.isFinite))return null;
        const mesh=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),
            new THREE.MeshLambertMaterial({color:tint}));
        mesh.position.set(x,y,z);mesh.name=name;
        parent.add(mesh);
        if(!this.dress(mesh,{style,tint,crown:false}))return mesh;
        return mesh;
    }
    /** Varre um grupo e veste todo prédio-caixa com nome compatível. */
    static dressGroup(group,pattern=/building|shop|warehouse/i){
        let n=0,seed=0;
        group?.traverse?.(o=>{
            if(o.isMesh&&pattern.test(o.name||'')&&this.dress(o,{seed:seed++}))n++;
        });
        return n;
    }
}
if(typeof module!=='undefined'&&module.exports)module.exports=DriverBuildingFacadeR92;
