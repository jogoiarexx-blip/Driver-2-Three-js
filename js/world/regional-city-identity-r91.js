/**
 * CP03 — Identidade urbana de Havana, Las Vegas e Rio (R91).
 *
 * Antes: fora de Chicago, metade das quadras (xadrez (x+z)%160) virava
 * praça e as demais recebiam um prédio genérico, o que deixava as cidades
 * ralas e parecidas entre si. Agora ~2/3 dessas praças viram quarteirões
 * com a arquitetura típica de cada cidade (1/3 continua praça):
 *
 *  Havana    casario colonial de 3–5 andares em tons pastel, arcadas com
 *            colunas no térreo, sacadas e cornijas; carros antigos
 *            coloridos estacionados; fortaleza com farol do outro lado
 *            da baía (cenário).
 *  Las Vegas cassinos baixos com torres de letreiro neon e torres de hotel;
 *            motéis em L com piscina; carros estacionados.
 *  Rio       torres de apartamentos altas e claras com faixas de varanda;
 *            morro de pedra arredondado no mar (cenário).
 *
 * Geometria 100% procedural e original. Tudo é agrupado em 2 malhas por
 * cidade (sólidos com cor por vértice + luzes/neon sem iluminação), ou
 * seja, 2 draw calls para todos os quarteirões novos. Cada prédio e carro
 * estacionado recebe colisor AABB real dentro do lote (calçadas, faixas e
 * cruzamentos ficam livres). Quadras especiais (casa, garagem secreta,
 * depósito, marcos regionais) e quadras junto à água não são tocadas.
 */
class DriverRegionalCityIdentity {
    static CITIES=['havana','vegas','rio'];
    static RESERVED=['-120:-120','120:120','200:-200','-280:-280','280:-280'];
    static rand(x,z,s){
        const v=Math.sin(x*12.9898+z*78.233+s*37.719)*43758.5453;
        return v-Math.floor(v);
    }
    static isParkBlock(bx,bz){return (bx+bz)%160===0;}
    /** Esta quadra deixa de ser praça e vira quarteirão típico? */
    static claims(city,bx,bz){
        const id=city?.preset?.id;
        if(!this.CITIES.includes(id)||!this.isParkBlock(bx,bz))return false;
        if(this.RESERVED.includes(bx+':'+bz))return false;
        if(this.rand(bx,bz,77)<.34)return false;          // 1/3 segue praça
        for(const [dx,dz] of [[0,0],[-26,-26],[26,-26],[-26,26],[26,26]])
            if(city.isWaterAt?.(bx+dx,bz+dz))return false;
        if(city._identityPreset!==id){city._identityPreset=id;city._identity={solid:[],glow:[],blocks:[]};}
        return true;
    }
    static color(hex,shade=1){
        return [((hex>>16)&255)/255*shade,((hex>>8)&255)/255*shade,(hex&255)/255*shade];
    }
    /** Caixa: centro (x, base y, z), dimensões; cor hex; sombra opcional. */
    static box(list,x,y,z,w,h,d,hex,shade=1){list.push({x,y,z,w,h,d,c:this.color(hex,shade)});}
    static collider(city,x,z,w,d){
        city.buildingBoxes.push({minX:x-w/2,maxX:x+w/2,minZ:z-d/2,maxZ:z+d/2,identityR91:true});
    }
    static addBlock(city,bx,bz){
        const id=city.preset.id,st=city._identity;
        st.blocks.push({x:bx,z:bz});
        if(id==='havana')this.havanaBlock(city,st,bx,bz);
        else if(id==='vegas')this.vegasBlock(city,st,bx,bz);
        else this.rioBlock(city,st,bx,bz);
        this.parkedCars(city,st,bx,bz,id);
    }
    // ---------------------------------------------------------------
    static havanaBlock(city,st,bx,bz){
        const pastel=[0xf4a6b8,0x7dd3c8,0xf6d77a,0xf3e7c9,0xa7e3b5,0xf2a27a,0x9cc7ef,0xe9b6e0];
        // Quatro casarões geminados em volta de um pátio central.
        for(const [ox,oz] of [[-9.5,-9.5],[9.5,-9.5],[-9.5,9.5],[9.5,9.5]]){
            const x=bx+ox,z=bz+oz,r=this.rand(x,z,1);
            const floors=3+Math.floor(r*3),h=floors*3.6+1.2,w=17,d=17;
            const col=pastel[Math.floor(this.rand(x,z,2)*pastel.length)];
            const worn=.82+this.rand(x,z,3)*.18;            // fachadas gastas
            // Térreo recuado (arcada) e corpo superior.
            this.box(st.solid,x,0,z,w-2.2,4.2,d-2.2,0x5b4636,.9);
            this.box(st.solid,x,4.2,z,w,h-4.2,d,col,worn);
            // Cornija e platibanda.
            this.box(st.solid,x,h,z,w+.8,.5,d+.8,0xf8f1e3,.95);
            this.box(st.solid,x,h+.5,z,w,.9,d,col,worn*.92);
            // Colunas da arcada nas duas fachadas voltadas para a rua.
            const fx=Math.sign(ox),fz=Math.sign(oz);
            for(let k=-2;k<=2;k++){
                this.box(st.solid,x+k*3.6,0,z+fz*(d/2-.4),.7,4.2,.7,0xf3ead8);
                this.box(st.solid,x+fx*(w/2-.4),0,z+k*3.6,.7,4.2,.7,0xf3ead8);
            }
            // Sacadas por andar + janelas escuras com venezianas.
            for(let f=1;f<floors;f++){
                const y=4.2+f*3.6-1.1;
                this.box(st.solid,x,y,z+fz*(d/2+.55),w-3,.25,1.1,0xe8e0d0);
                this.box(st.solid,x+fx*(w/2+.55),y,z,1.1,.25,d-3,0xe8e0d0);
                for(let k=-1;k<=1;k++){
                    this.box(st.solid,x+k*4.6,y+.4,z+fz*(d/2+.05),1.6,2.2,.12,0x2f5d50);
                    this.box(st.solid,x+fx*(w/2+.05),y+.4,z+k*4.6,.12,2.2,1.6,0x2f5d50);
                }
            }
            this.collider(city,x,z,w,d);
        }
    }
    static vegasBlock(city,st,bx,bz){
        const r=this.rand(bx,bz,5);
        const neon=[0xff2bd6,0x22e3ff,0xffe14d,0x7cff4f,0xff7a1a,0xb06bff];
        const pick=s=>neon[Math.floor(this.rand(bx,bz,s)*neon.length)];
        if(r<.6){
            // Cassino: pódio largo + torre de hotel + letreiro neon.
            const ph=9+r*4;
            this.box(st.solid,bx,0,bz,38,ph,30,0xe7dcc6);
            this.box(st.solid,bx,ph,bz,39,.6,31,0xb08d57);
            this.collider(city,bx,bz,38,30);
            const th=42+this.rand(bx,bz,6)*48;
            const tx=bx+(this.rand(bx,bz,7)<.5?-8:8);
            this.box(st.solid,tx,ph,bz,14,th,12,0xd8c9a8);
            // Faixas de janelas iluminadas (brilham à noite).
            for(let y=ph+3;y<ph+th-2;y+=4.5)
                this.box(st.glow,tx,y,bz,14.15,.9,12.15,0xffd98a);
            this.box(st.glow,tx,ph+th,bz,14.4,1.2,12.4,pick(8));
            // Marquise da entrada e letreiro vertical.
            this.box(st.glow,bx,ph-2.6,bz-15.4,26,1.1,.5,pick(9));
            const sx=bx+(tx<bx?14:-14);
            this.box(st.solid,sx,0,bz-12,1.2,ph+16,1.2,0x404040);
            this.box(st.glow,sx,ph+4,bz-12,5,12,1.6,pick(10));
            this.box(st.glow,sx,ph+16.5,bz-12,6.5,2.2,1.9,pick(11));
        }else{
            // Motel em L de dois andares com piscina.
            this.box(st.solid,bx-8,0,bz,14,7,36,0xf1e4cf);
            this.box(st.solid,bx+7,0,bz+12,16,7,12,0xf1e4cf);
            this.box(st.solid,bx-8,7,bz,15,.4,37,0x9b2c2c);
            this.box(st.solid,bx+7,7,bz+12,17,.4,13,0x9b2c2c);
            this.collider(city,bx-8,bz,14,36);this.collider(city,bx+7,bz+12,16,12);
            this.box(st.solid,bx+7,.05,bz-6,12,.08,9,0x22b8e6);   // piscina
            for(let z=-15;z<=15;z+=5)this.box(st.glow,bx-.8,3.6,bz+z,.2,.5,2.4,0xfff1b8);
            this.box(st.solid,bx+16,0,bz-16,.9,12,.9,0x404040);
            this.box(st.glow,bx+16,12,bz-16,7,3,1.1,pick(12));
        }
    }
    static rioBlock(city,st,bx,bz){
        const tones=[0xf8f8f2,0xf1ece1,0xe9f1f2,0xf5e6d3,0xdfe9e2];
        // Duas torres esbeltas por quarteirão, com faixas de varandas.
        for(const [ox,oz] of [[-9,-7],[9,8]]){
            const x=bx+ox,z=bz+oz,r=this.rand(x,z,4);
            const h=26+r*34,w=15,d=13;
            const c=tones[Math.floor(this.rand(x,z,5)*tones.length)];
            this.box(st.solid,x,0,z,w,h,d,c);
            for(let y=4;y<h-1;y+=3.2){
                this.box(st.solid,x,y,z,w+1.2,.35,d+1.2,0xfafafa);
                this.box(st.solid,x,y+.4,z,w+.15,1.7,d+.15,0x6a8ea8,.9);  // vidro
            }
            this.box(st.solid,x,h,z,w*.5,2.2,d*.5,0xd6d3d1);              // casa de máquinas
            this.collider(city,x,z,w+1.2,d+1.2);
        }
        // Calçadão de pedra portuguesa em ondas (faixa clara/escura).
        for(let k=-4;k<=4;k++)
            this.box(st.solid,bx+k*5,.05,bz-21,2.5,.03,4,k%2?0x1f2937:0xf3f4f6);
    }
    /** Carros estacionados junto ao meio-fio, longe das esquinas. */
    static parkedCars(city,st,bx,bz,id){
        const palette=id==='havana'?[0xe11d48,0x0ea5e9,0xfacc15,0x10b981,0xf472b6,0xfef3c7]:
            id==='vegas'?[0xf8fafc,0x111827,0xb91c1c,0xd4af37]:[0x64748b,0xe2e8f0,0x1d4ed8,0x334155];
        const sides=[[0,-1],[0,1],[-1,0],[1,0]];
        for(const [sx,sz] of sides){
            if(this.rand(bx+sx,bz+sz,9)<.45)continue;
            const along=sx===0;            // lado norte/sul: carro alinhado em X
            for(const t of [-8,6]){
                if(this.rand(bx+t,bz+sx*3+sz,13)<.35)continue;
                const x=bx+(along?t:sx*27.6),z=bz+(along?sz*27.6:t);
                if(city.isWaterAt?.(x,z))continue;
                const col=palette[Math.floor(this.rand(x,z,14)*palette.length)];
                const L=4.8,W=2.1;
                const w=along?L:W,d=along?W:L;
                this.box(st.solid,x,.35,z,w,.95,d,col);
                this.box(st.solid,x,1.3,z,w*(along?.55:.9),.75,d*(along?.9:.55),0x1e293b);
                this.box(st.solid,x,.6,z,w*1.02,.18,d*1.02,0xe5e7eb);       // friso cromado
                this.collider(city,x,z,w,d);
            }
        }
    }
    /** Cenário fora dos limites jogáveis (sem colisão). */
    static scenery(city,st){
        const id=city.preset.id;
        if(id==='havana'){
            // Fortaleza no promontório do outro lado da baía + farol.
            const fx=470,fz=330;
            this.box(st.solid,fx,0,fz,90,10,60,0xbfa27a);
            this.box(st.solid,fx,10,fz,70,4,44,0xc9ad86);
            for(const [ox,oz] of [[-45,-30],[45,-30],[-45,30],[45,30]])
                this.box(st.solid,fx+ox,0,fz+oz,12,16,12,0xb39168);
            this.box(st.solid,fx+20,14,fz-10,6,26,6,0xf1e5cf);
            this.box(st.glow,fx+20,40,fz-10,4,3,4,0xfff3b0);
        }else if(id==='rio'){
            // Morro de pedra arredondado (cone escalonado) no mar.
            const rx=-500,rz=-230;
            for(let i=0;i<9;i++){
                const s=1-i/9;
                this.box(st.solid,rx,i*13,rz,90*s+20,13,70*s+16,0x6b6f66,.85+i*.02);
            }
            this.box(st.solid,rx,117,rz,14,5,12,0x3f6212);
        }
    }
    // ---------------------------------------------------------------
    static mesh(list,unlit){
        const n=list.length*36,pos=new Float32Array(n*3),nor=new Float32Array(n*3),col=new Float32Array(n*3);
        const faces=[ // normal, 4 cantos (u,v,w em -1/1)
            [[1,0,0],[[1,-1,-1],[1,1,-1],[1,1,1],[1,-1,1]]],
            [[-1,0,0],[[-1,-1,1],[-1,1,1],[-1,1,-1],[-1,-1,-1]]],
            [[0,1,0],[[-1,1,-1],[-1,1,1],[1,1,1],[1,1,-1]]],
            [[0,-1,0],[[-1,-1,1],[-1,-1,-1],[1,-1,-1],[1,-1,1]]],
            [[0,0,1],[[1,-1,1],[1,1,1],[-1,1,1],[-1,-1,1]]],
            [[0,0,-1],[[-1,-1,-1],[-1,1,-1],[1,1,-1],[1,-1,-1]]]];
        let i=0;
        for(const b of list){
            const hx=b.w/2,hy=b.h/2,hz=b.d/2,cy=b.y+hy;
            for(const [nrm,q] of faces){
                // Sombreamento simples por face nos sólidos (estilo PS1).
                const sh=unlit?1:(nrm[1]>0?1.04:nrm[1]<0?.55:nrm[0]!==0?.86:.94);
                for(const k of [0,1,2,0,2,3]){
                    const c=q[k];
                    pos[i*3]=b.x+c[0]*hx;pos[i*3+1]=cy+c[1]*hy;pos[i*3+2]=b.z+c[2]*hz;
                    nor[i*3]=nrm[0];nor[i*3+1]=nrm[1];nor[i*3+2]=nrm[2];
                    col[i*3]=Math.min(1,b.c[0]*sh);col[i*3+1]=Math.min(1,b.c[1]*sh);col[i*3+2]=Math.min(1,b.c[2]*sh);
                    i++;
                }
            }
        }
        const g=new THREE.BufferGeometry();
        g.setAttribute('position',new THREE.BufferAttribute(pos,3));
        g.setAttribute('normal',new THREE.BufferAttribute(nor,3));
        g.setAttribute('color',new THREE.BufferAttribute(col,3));
        g.computeBoundingSphere();
        const m=new THREE.Mesh(g,unlit?new THREE.MeshBasicMaterial({vertexColors:true}):
            new THREE.MeshLambertMaterial({vertexColors:true}));
        return m;
    }
    /** Monta as malhas da cidade (chamado depois dos overhauls). */
    static finish(city){
        const st=city._identity;
        if(!st||city._identityPreset!==city.preset?.id||typeof THREE==='undefined')return null;
        this.scenery(city,st);
        const group=new THREE.Group();group.name='regional-city-identity-r91-'+city.preset.id;
        if(st.solid.length){const m=this.mesh(st.solid,false);m.name='identity-solid';
            m.receiveShadow=true;group.add(m);}
        if(st.glow.length){const m=this.mesh(st.glow,true);m.name='identity-glow';group.add(m);}
        city.cityGroup.add(group);
        city.identityR91={blocks:st.blocks.length,boxes:st.solid.length+st.glow.length,group};
        city._identity=null;city._identityPreset=null;
        return city.identityR91;
    }
}
if(typeof window!=='undefined')window.DriverRegionalCityIdentity=DriverRegionalCityIdentity;
