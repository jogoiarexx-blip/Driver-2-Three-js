/**
 * R94 — fachadas reais para estabelecimentos e imóveis (sem placas em postes).
 *
 * Cada local vira uma porta de verdade na parede do prédio à frente da
 * calçada, com letreiro COLADO na fachada e um visual próprio por tipo
 * (casa, garagem, restaurante, táxi, oficina, concessionária, hospital,
 * delegacia, transportadora, clube, loja, luxo; posto = bombas + cobertura).
 * Se não houver prédio atrás da calçada, constrói-se um pequeno edifício
 * com colisão em terreno livre. Só geometria/colisão local: nada da malha
 * viária, de missões ou de saves é alterado.
 *
 * Quadro local: origem no centro da base da porta, +x lateral, +z para a rua.
 */
class DriverPlaceBuildingsR94 {
    static cache={geo:new Map(),mat:new Map(),tex:new Map(),sign:new Map()};
    static ROOMS=new Set(['casa','garagem','restaurante','taxi','oficina','concessionaria',
        'loja','hospital','delegacia','transportadora','clube','luxo']);
    static hasInterior(type){return this.ROOMS.has(type);}

    // ---------------------------------------------------------------- plano
    /** Pura (testável): acha a parede atrás da calçada ou um terreno livre. */
    /** Tipos que ganham um edifício próprio num terreno livre (não uma placa na parede de outro). */
    static LOT={posto:{w:13,d:8,h:3.8,wall:0xe5e7eb},oficina:{w:15,d:10,h:5.8,wall:0x6b7280},
        loja:{w:11,d:8,h:4.4,wall:0xd6d3d1},concessionaria:{w:16,d:10,h:5,wall:0xe2e8f0},
        restaurante:{w:11,d:8,h:4.4,wall:0xb45309},taxi:{w:9,d:7,h:4.2,wall:0xfacc15}};
    static lotPlan(city,spot,size){
        const nx=Math.sin(spot.heading),nz=Math.cos(spot.heading),tx=-nz,tz=nx;
        const blocked=(x,z,r=.25)=>!!city.isPointBlocked?.(x,z,r,.3);
        if(blocked(spot.x,spot.z,.4))return null;
        const off=1.7+size.d/2,cx=spot.x-nx*off,cz=spot.z-nz*off;
        for(let a=-size.w/2-1;a<=size.w/2+1;a+=2)for(let b=-size.d/2-1;b<=size.d/2+1;b+=2){
            const px=cx+tx*a+nx*b,pz=cz+tz*a+nz*b;
            if(blocked(px,pz,.7)||city.isWaterAt?.(px,pz))return null;
        }
        return {mode:'kiosk',lot:size,nx,nz,face:1.7,
            wall:{x:spot.x-nx*1.7,z:spot.z-nz*1.7},center:{x:cx,z:cz},
            door:{x:spot.x,z:spot.z},out:{x:spot.x+nx*1.6,z:spot.z+nz*1.6},
            heading:spot.heading};
    }
    static plan(city,spot,type){
        const size=this.LOT[type];
        if(size){const lot=this.lotPlan(city,spot,size);if(lot)return lot;}
        // heading = atan2(dx,dz): direção da calçada para a RUA; o prédio fica no sentido oposto.
        const nx=Math.sin(spot.heading),nz=Math.cos(spot.heading);
        const blocked=(x,z,r=.25)=>!!city.isPointBlocked?.(x,z,r,.3);
        if(blocked(spot.x,spot.z,.4))return null;
        for(let d=.5;d<=14;d+=.5){
            const px=spot.x-nx*d,pz=spot.z-nz*d;
            if(blocked(px,pz,.2)){
                // Face do prédio: um passo antes do primeiro ponto bloqueado.
                const f=d-.25;
                const ok=!city.isWaterAt?.(spot.x,spot.z)&&d<=12;
                if(!ok)break;
                return {mode:'wall',nx,nz,face:f,
                    wall:{x:spot.x-nx*f,z:spot.z-nz*f},
                    door:{x:spot.x,z:spot.z},out:{x:spot.x+nx*1.6,z:spot.z+nz*1.6},
                    heading:spot.heading};
            }
        }
        // Terreno livre: pequeno edifício 9x7 atrás da calçada, se tudo livre.
        const cx=spot.x-nx*5.2,cz=spot.z-nz*5.2;
        const tx=-nz,tz=nx; // lateral
        for(const a of [-4.8,0,4.8])for(const b of [-4,0,4]){
            const px=cx+tx*a+nx*b*-1,pz=cz+tz*a+nz*b*-1;
            if(blocked(px,pz,.8)||city.isWaterAt?.(px,pz))return null;
        }
        return {mode:'kiosk',nx,nz,face:1.7,
            wall:{x:spot.x-nx*1.7,z:spot.z-nz*1.7},center:{x:cx,z:cz},
            door:{x:spot.x,z:spot.z},out:{x:spot.x+nx*1.6,z:spot.z+nz*1.6},
            heading:spot.heading};
    }

    // ------------------------------------------------------------- recursos
    static mat(color,opts={}){
        const key=color+'|'+(opts.basic?1:0)+'|'+(opts.opacity??1);
        if(!this.cache.mat.has(key)){
            const o={color};
            if(opts.opacity!=null&&opts.opacity<1){o.transparent=true;o.opacity=opts.opacity}
            this.cache.mat.set(key,opts.basic?new THREE.MeshBasicMaterial(o):new THREE.MeshLambertMaterial(o));
        }
        return this.cache.mat.get(key);
    }
    static geo(w,h,d){
        const k=w+'x'+h+'x'+d;
        if(!this.cache.geo.has(k))this.cache.geo.set(k,new THREE.BoxGeometry(w,h,d));
        return this.cache.geo.get(k);
    }
    static signTexture(text,bg,fg='#0f172a',icon=''){
        const key=text+'|'+bg+'|'+fg+'|'+icon;
        if(this.cache.tex.has(key))return this.cache.tex.get(key);
        if(typeof document==='undefined')return null;
        const c=document.createElement('canvas');c.width=512;c.height=128;
        const x=c.getContext('2d');
        x.fillStyle=bg;x.fillRect(0,0,512,128);
        x.strokeStyle=fg;x.lineWidth=7;x.strokeRect(5,5,502,118);
        x.fillStyle=fg;x.textBaseline='middle';x.textAlign='center';
        let size=58;x.font='800 '+size+'px sans-serif';
        const label=(icon?icon+' ':'')+text;
        while(x.measureText(label).width>470&&size>24){size-=3;x.font='800 '+size+'px sans-serif'}
        x.fillText(label,256,68);
        const t=new THREE.CanvasTexture(c);
        if(THREE.sRGBEncoding)t.encoding=THREE.sRGBEncoding;
        this.cache.tex.set(key,t);
        return t;
    }

    // --------------------------------------------------------------- build
    /** Retorna {group,collider?}; o grupo já está na posição/rotação certas. */
    static build(city,place,plan,style){
        const g=new THREE.Group();g.name='r94-place-'+place.id;
        const L=new THREE.Group();g.add(L);
        const add=(w,h,d,x,y,z,color,o={})=>{
            const m=new THREE.Mesh(this.geo(w,h,d),this.mat(color,o));
            m.position.set(x,y,z);L.add(m);return m;
        };
        const out={group:g,collider:null,add};
        if(plan.mode==='kiosk'){
            const Z=plan.lot||{w:9,d:7,h:4.6,wall:0x9ca3af};
            const m=new THREE.Mesh(this.geo(Z.w,Z.h,Z.d),this.mat(style.wall||Z.wall));
            m.position.set(0,Z.h/2,-Z.d/2);L.add(m);
            add(Z.w+.4,.35,Z.d+.4,0,Z.h+.17,-Z.d/2,style.roof||0x475569);
            // Rodapé e faixa de cor do negócio dão volume à fachada.
            add(Z.w+.1,.35,.2,0,.17,.05,0x374151);
            const cx=plan.center.x,cz=plan.center.z;
            const alongX=Math.abs(plan.nx)>Math.abs(plan.nz);
            const hw=(alongX?Z.d:Z.w)/2,hd=(alongX?Z.w:Z.d)/2;
            out.collider={minX:cx-hw,maxX:cx+hw,minZ:cz-hd,maxZ:cz+hd,r94Place:place.id};
        }
        const kit=this.KITS[place.type]||this.KITS.loja;
        kit.call(this,out,style,place);
        // Um lote opaco por tipo de iluminação em cada fachada. Vidros e
        // letreiros continuam separados, com seus materiais e UVs originais.
        this.merge(g);
        // Posição: a base da porta fica na face da parede.
        g.position.set(plan.wall.x,place.y||0,plan.wall.z);
        g.rotation.y=plan.heading;
        return out;
    }
    /**
     * Funde todas as Mesh filhas (com transformações assadas) agrupando por material.
     * Retorna o número de malhas removidas.
     */
    static merge(root){
        if(typeof THREE==='undefined')return 0;
        root.updateMatrixWorld(true);
        const inv=new THREE.Matrix4().copy(root.matrixWorld).invert();
        const buckets=new Map();let removed=0;
        const meshes=[];root.traverse(o=>{if(o.isMesh&&o.geometry&&o.material&&!Array.isArray(o.material))meshes.push(o);});
        for(const m of meshes){
            const geo=m.geometry;if(!geo.attributes?.position)continue;
            const source=m.material;
            const solid=!source.map&&!source.transparent&&
                (source.isMeshLambertMaterial||source.isMeshBasicMaterial);
            const key=solid?source.type:source.uuid;
            let b=buckets.get(key);
            if(!b){
                let material=source;
                if(solid){
                    if(!this.cache.mat.has(key)){
                        const shared=new source.constructor({vertexColors:true});
                        shared.userData.driverSharedMaterial=true;
                        this.cache.mat.set(key,shared);
                    }
                    material=this.cache.mat.get(key);
                }
                b={material,pos:[],nor:[],uv:[],colors:[],idx:[],base:0};
                buckets.set(key,b);
            }
            const mat=new THREE.Matrix4().multiplyMatrices(inv,m.matrixWorld);
            const nmat=new THREE.Matrix3().getNormalMatrix(mat);
            const P=geo.attributes.position,N=geo.attributes.normal,U=geo.attributes.uv;
            const v=new THREE.Vector3();
            for(let i=0;i<P.count;i++){
                v.fromBufferAttribute(P,i).applyMatrix4(mat);b.pos.push(v.x,v.y,v.z);
                if(solid){
                    const shade=source.isMeshBasicMaterial?1:.72+.28*Math.min(1,Math.max(0,v.y/2));
                    const c=source.color;
                    b.colors.push(Math.round(c.r*shade*255),Math.round(c.g*shade*255),Math.round(c.b*shade*255));
                }
                if(N){v.fromBufferAttribute(N,i).applyMatrix3(nmat).normalize();b.nor.push(v.x,v.y,v.z);}else b.nor.push(0,1,0);
                if(!solid&&U)b.uv.push(U.getX(i),U.getY(i));
            }
            if(geo.index){for(let i=0;i<geo.index.count;i++)b.idx.push(geo.index.getX(i)+b.base);}
            else for(let i=0;i<P.count;i++)b.idx.push(i+b.base);
            b.base+=P.count;
            m.parent?.remove(m);removed++;
        }
        for(const b of buckets.values()){
            const geo=new THREE.BufferGeometry();
            geo.setAttribute('position',new THREE.Float32BufferAttribute(b.pos,3));
            geo.setAttribute('normal',new THREE.Float32BufferAttribute(b.nor,3));
            if(b.uv.length)geo.setAttribute('uv',new THREE.Float32BufferAttribute(b.uv,2));
            if(b.colors.length)geo.setAttribute('color',new THREE.Uint8BufferAttribute(b.colors,3,true));
            geo.setIndex(b.idx);
            const mesh=new THREE.Mesh(geo,b.material);
            mesh.userData.r94Merged=true;
            root.add(mesh);
        }
        return removed;
    }
    /** Letreiro plano colado na fachada. */
    static sign(out,text,bg,fg,w,h,y,z=.09,icon=''){
        const tex=this.signTexture(text,bg,fg,icon);
        const frame=out.add(w+.18,h+.18,.12,0,y,z-.02,0x1f2937);
        if(!this.cache.sign.has(tex)){
            const material=new THREE.MeshBasicMaterial({map:tex});
            material.userData.driverSharedMaterial=true;
            this.cache.sign.set(tex,material);
        }
        const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),this.cache.sign.get(tex));
        m.position.set(0,y,z+.05);out.group.children[0].add(m);
        return frame;
    }
    static door(out,color,w=1.7,h=2.7,glass=false){
        out.add(w+.5,h+.3,.14,0,(h+.3)/2,.07,0x1e293b);          // batente
        out.add(w,h,.12,0,h/2,.16,color);                         // folha
        if(glass)out.add(w*.6,h*.45,.05,0,h*.62,.24,0x7dd3fc,{opacity:.75});
        out.add(.07,.28,.1,w*.34,h*.45,.27,0xd1d5db);              // maçaneta
        out.add(w+.7,.2,1.0,0,.1,.55,0x9ca3af);                   // soleira/degrau
    }
    static awning(out,colors,w=4.2,y=3.35){
        const n=colors.length,seg=w/n;
        for(let i=0;i<n;i++){
            const m=out.add(seg,.12,1.25,-w/2+seg*(i+.5),y,.7,colors[i]);
            m.rotation.x=.22;
        }
        out.add(w,.22,.06,0,y-.2,1.28,colors[0]);
    }
    static windowPane(out,x,y,w,h,lit=true){
        out.add(w+.2,h+.2,.1,x,y,.06,0x1e293b);
        out.add(w,h,.08,x,y,.12,lit?0xffd797:0x7dd3fc,{basic:lit});
        out.add(.065,h,.055,x,y,.19,0x344054);
        out.add(w,.065,.055,x,y+h*.22,.19,0x344054);
        out.add(w+.34,.12,.34,x,y-h*.5-.08,.18,0x8997a5);
    }
    static pump(out,x,z){
        out.add(.9,1.6,.7,x,.8,z,0xdc2626);
        out.add(.7,.4,.05,x,1.35,z+.37,0x111827);
        out.add(.15,.6,.15,x+.55,.9,z,0x111827);
    }
}
DriverPlaceBuildingsR94.KITS={
    casa(out,s,p){
        const pal=[0x7f1d1d,0x1e3a8a,0x14532d,0x78350f];
        this.door(out,pal[(p.def?.price||0)%pal.length||0]);
        out.add(3.4,.18,1.7,0,3.15,.85,0x7f2d1c);                  // telhadinho do alpendre
        out.add(.2,3.1,.2,-1.55,1.55,1.5,0xe5e7eb);out.add(.2,3.1,.2,1.55,1.55,1.5,0xe5e7eb);
        this.windowPane(out,-3.0,1.9,1.4,1.3);
        out.add(1.6,.45,.5,-3.0,.9,.45,0x365314);                  // jardineira
        this.sign(out,p.def?.save?'LAR':'CASA','#fef3c7','#7c2d12',.9,.42,2.9,.02);
    },
    luxo(out,s,p){
        this.door(out,0x111827,2.6,3.2,true);
        out.add(.45,4.4,.45,-2.1,2.2,1.2,0xf5f5f4);out.add(.45,4.4,.45,2.1,2.2,1.2,0xf5f5f4);
        out.add(5.4,.4,1.6,0,4.6,.95,0xca8a04);
        out.add(2.4,.04,3.5,0,.03,1.9,0x991b1b);                   // tapete vermelho
        for(const x of [-3.2,3.2])out.add(.3,.3,.3,x,2.6,.2,0xfde68a,{basic:true});
        this.sign(out,'RESIDENCIAL ROYALE','#111827','#facc15',4.2,.8,5.3,.1);
    },
    garagem(out,s,p){
        out.add(4.6,3.3,.14,0,1.65,.1,0x374151);
        for(let i=0;i<7;i++)out.add(4.4,.06,.05,0,.4+i*.45,.2,0x9ca3af);
        out.add(4.8,.3,.16,0,.15,.12,0xfacc15);
        out.add(1.0,2.2,.14,3.5,1.1,.08,0x4b5563);
        this.sign(out,'GARAGEM','#facc15','#111827',3.6,.8,4.0);
    },
    restaurante(out,s,p){
        this.door(out,0x7f1d1d,1.6,2.6,true);
        this.windowPane(out,-3.0,1.6,2.8,1.7,true);
        this.awning(out,[0xdc2626,0xf5f5f4,0xdc2626,0xf5f5f4,0xdc2626,0xf5f5f4],5.4,3.35);
        out.add(.9,1.2,.1,2.3,1.5,.16,0x1f2937);                   // quadro de cardápio
        this.sign(out,'RESTAURANTE','#fff7ed','#9a3412',4.2,.8,4.15,.1,'🍴');
    },
    taxi(out,s,p){
        this.door(out,0x111827,1.8,2.6,true);
        for(let i=0;i<14;i++)out.add(.45,.4,.08,-2.9+i*.45,3.0+(i%2)*.0,.12,i%2?0x111827:0xfacc15);
        for(let i=0;i<14;i++)out.add(.45,.4,.08,-2.9+i*.45,3.4,.12,i%2?0xfacc15:0x111827);
        this.windowPane(out,-3.4,1.5,1.6,1.3,true);
        this.sign(out,'PONTO DE TÁXI','#facc15','#111827',3.8,.8,4.5,.1);
        out.add(.9,.35,.3,0,5.1,.22,0xfacc15);                     // lâmpada de táxi
    },
    oficina(out,s,p){
        // Dois portões de serviço + porta do escritório, em edifício próprio.
        for(const x of [-3.6,.4]){
            out.add(3.4,3.5,.14,x,1.75,.1,0x475569);
            for(let i=0;i<6;i++)out.add(3.2,.07,.05,x,.5+i*.52,.2,0x94a3b8);
            out.add(3.6,.15,.18,x,3.6,.12,0xf97316);
        }
        this.door(out,0x1e3a8a,1.3,2.5,true);                  // sempre no centro-x=0 → deslocado abaixo
        out.group.children[0].children.slice(-5).forEach(m=>{m.position.x+=5.6;});
        out.add(.9,.9,.9,-6.4,.45,1.8,0x111827);out.add(.9,.9,.9,-6.4,1.35,1.8,0x1f2937);   // pneus
        out.add(.9,.9,.9,-5.4,.45,2.1,0x111827);
        out.add(.6,1.1,.6,6.3,.55,1.5,0xdc2626);                                            // bomba de óleo
        this.sign(out,'OFICINA MECÂNICA','#f97316','#111827',5.2,.9,4.75,.1,'🔧');
    },
    concessionaria(out,s,p){
        out.add(6.4,3.2,.1,0,1.7,.08,0x38bdf8,{opacity:.55});
        out.add(6.6,.18,.14,0,3.35,.08,0x0f172a);out.add(6.6,.18,.14,0,.1,.08,0x0f172a);
        for(const x of [-3.2,-1.1,1.1,3.2])out.add(.1,3.2,.14,x,1.7,.1,0x0f172a);
        this.door(out,0x0f172a,1.5,2.6,true);
        out.add(2.2,.5,1.0,-2.3,.35,1.0,0xe5e7eb);out.add(1.8,.55,.95,-2.3,.85,1.0,0x22d3ee); // carro de exposição
        this.sign(out,'CONCESSIONÁRIA','#0e7490','#ecfeff',4.6,.8,4.35,.1,'🚗');
    },
    loja(out,s,p){
        this.door(out,0x365314,1.6,2.6,true);
        this.windowPane(out,-3.3,1.7,3.0,1.7,true);this.windowPane(out,3.3,1.7,3.0,1.7,true);
        this.awning(out,[0xa3e635,0xf8fafc,0xa3e635,0xf8fafc],7.6,3.3);
        out.add(1.3,.9,.5,-4.6,.45,1.4,0x7c2d12);                                           // caixotes à venda
        this.sign(out,'LOJA 24H','#ecfccb','#365314',3.4,.8,4.1,.1,'🛒');
    },
    hospital(out,s,p){
        this.door(out,0xe5e7eb,3.0,2.8,true);
        out.add(5.2,.25,1.8,0,3.4,.95,0xf5f5f4);
        out.add(.3,.3,.3,-2.4,3.7,.4,0xef4444,{basic:true});out.add(.3,.3,.3,2.4,3.7,.4,0x3b82f6,{basic:true});
        out.add(1.0,.3,.1,0,5.2,.1,0xef4444);out.add(.3,1.0,.1,0,5.2,.1,0xef4444);   // cruz
        this.sign(out,'HOSPITAL','#f8fafc','#b91c1c',3.4,.8,4.35,.1);
    },
    delegacia(out,s,p){
        this.door(out,0x1e3a8a,2.8,2.8,true);
        out.add(.45,.45,.45,-2.4,3.7,.3,0x3b82f6,{basic:true});out.add(.45,.45,.45,2.4,3.7,.3,0x3b82f6,{basic:true});
        for(let i=0;i<3;i++)out.add(5.4-i*.8,.18,1.0,0,.09+i*.18,1.0+i*.0,0x9ca3af);   // degraus
        out.add(6.0,.35,.1,0,3.3,.12,0x1e3a8a);
        this.sign(out,'DELEGACIA','#1e3a8a','#f8fafc',3.4,.8,4.35,.1,'🚔');
    },
    transportadora(out,s,p){
        out.add(3.6,3.2,.14,-1.9,1.6,.1,0x64748b);out.add(3.6,3.2,.14,1.9,1.6,.1,0x64748b);
        for(const x of [-1.9,1.9])for(let i=0;i<6;i++)out.add(3.4,.06,.05,x,.4+i*.5,.2,0x94a3b8);
        out.add(1.2,1.2,1.2,4.3,.6,1.6,0x92400e);out.add(1.2,1.2,1.2,4.3,1.8,1.6,0x78350f);  // caixas
        out.add(8.0,.3,.06,0,3.55,.1,0xf59e0b);
        this.sign(out,'TRANSPORTADORA','#f59e0b','#111827',4.6,.8,4.5,.1,'📦');
    },
    clube(out,s,p){
        this.door(out,0x0f172a,2.4,2.8,true);
        for(let i=0;i<12;i++)out.add(.5,.5,.08,-2.75+i*.5,3.35+(i%2)*.5,.12,i%2?0xf8fafc:0x111827);
        out.add(.25,2.2,.25,-3.3,1.1,1.0,0x7f1d1d);out.add(.25,2.2,.25,3.3,1.1,1.0,0x7f1d1d);
        this.sign(out,'CLUBE DE CORRIDAS','#111827','#f97316',4.8,.8,4.9,.1,'🏁');
    },
    posto(out,s,p){
        // Posto real: loja de conveniência ao fundo, cobertura com 4 bombas e totem de preços.
        if(p.plan?.lot){
            this.door(out,0x0f766e,1.8,2.6,true);
            this.windowPane(out,-3.8,1.7,3.2,1.5,true);this.windowPane(out,3.8,1.7,3.2,1.5,true);
            out.add(11.5,.45,.2,0,3.45,.15,0xdc2626);
            this.sign(out,'CONVENIÊNCIA','#fef9c3','#7f1d1d',4.0,.55,3.45,.26);
        }
        const zc=p.plan?.lot?4.4:2.6;
        for(const x of [-4.6,4.6])out.add(.3,4.2,.3,x,2.1,zc,0x94a3b8);
        out.add(10.4,.45,4.4,0,4.3,zc,0xfacc15);
        out.add(10.4,.22,.14,0,4.0,zc+2.2,0xdc2626);
        for(const x of [-2.4,2.4]){out.add(1.4,.14,3.0,x,.08,zc,0x9ca3af);   // ilha
            this.pump(out,x-.35,zc);this.pump(out,x+.35,zc);}
        // Totem de preços na calçada (poste com painel iluminado).
        out.add(.35,5.2,.35,-6.8,2.6,zc+1.4,0x475569);
        out.add(1.6,1.8,.3,-6.8,5.1,zc+1.4,0xfacc15);
        out.add(1.3,.4,.05,-6.8,5.5,zc+1.57,0xdc2626,{basic:true});
        out.add(1.3,.9,.05,-6.8,4.8,zc+1.57,0x111827);
        this.sign(out,'POSTO','#facc15','#111827',3.0,.7,4.7,zc+2.3,'⛽');
    }
};
if(typeof module!=='undefined'&&module.exports)module.exports=DriverPlaceBuildingsR94;
