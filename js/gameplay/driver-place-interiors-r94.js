/**
 * R94 — interiores sob demanda dos estabelecimentos e imóveis.
 * Um cômodo de 24x22 m por local (mesmo recinto do interiorArea/Tanner),
 * montado ao entrar e descartado ao sair; um único interior detalhado por vez.
 * Cada tipo tem layout próprio e um ponto de atendimento (counter) onde
 * E/K abre o painel daquele local. Móveis grandes têm colisão.
 *
 * Coordenadas dos layouts: relativas ao centro do cômodo (x lateral, z
 * profundidade); a porta (saída) fica no lado sul, z = -10.8.
 */
class DriverPlaceInteriorsR94 {
    static BASE_X=1500;
    static BASE_Z=-320;
    static SPACING=40;
    static COUNTERS={
        casa:{x:6,z:-6,label:'Escrivaninha'},luxo:{x:-6,z:8,label:'Bar'},
        garagem:{x:-8,z:2,label:'Bancada'},restaurante:{x:0,z:5.2,label:'Balcão'},
        taxi:{x:0,z:5,label:'Despachante'},oficina:{x:-8,z:7,label:'Balcão da oficina'},
        concessionaria:{x:8,z:-3,label:'Recepção'},loja:{x:-8,z:-3.5,label:'Caixa'},
        hospital:{x:0,z:-1,label:'Recepção'},delegacia:{x:0,z:2,label:'Balcão de atendimento'},
        transportadora:{x:6,z:5,label:'Mesa de despacho'},clube:{x:7,z:7,label:'Bar do clube'}
    };

    /** Pura: layout (peças relativas) de um tipo. Retorna {parts,solids,counter,floor,wall}. */
    static layout(type){
        const parts=[],solids=[];
        // B: peça (x,y,z centro; w,h,d); s=true => colisão; glow=true => sem sombreamento.
        const B=(x,y,z,w,h,d,color,s=false,glow=false)=>{
            parts.push([x,y,z,w,h,d,color,glow]);
            if(s)solids.push([x,z,w,d]);
        };
        const pal={
            casa:[0x8b6b4a,0xf1e7d3],luxo:[0x3f2f26,0xe7dfcf],garagem:[0x57534e,0x94a3b8],
            restaurante:[0xe5e7eb,0xfde2e2],taxi:[0x6b7280,0xfef3c7],oficina:[0x44403c,0x94a3b8],
            concessionaria:[0xf1f5f9,0xe2e8f0],loja:[0xe5e7eb,0xd9f99d],hospital:[0xf8fafc,0xdbeafe],
            delegacia:[0x64748b,0xcbd5e1],transportadora:[0x78716c,0xa8a29e],clube:[0x18181b,0x27272a]
        }[type]||[0x6b7280,0xe5e7eb];
        const counter=this.COUNTERS[type]||{x:0,z:4,label:'Balcão'};
        switch(type){
        case 'casa':
            B(-6,.03,5,7,.05,5.5,0x7c3a2c);                            // tapete
            B(-6,.5,8,5.4,1,1.8,0x475569,true);B(-6,1.1,8.9,5.4,1.2,.4,0x475569);   // sofá
            B(-6,.28,4,3,.55,1.6,0x78350f,true);                       // mesa de centro
            B(-6,.5,10.3,4.2,.9,.9,0x1f2937,true);B(-6,1.5,10.4,2.8,1.4,.15,0x0b0f14,false,true); // TV
            B(10,.9,6,1.6,1.8,8,0xe5e7eb,true);B(10.4,1.3,10.2,1.2,2.6,1.2,0xcbd5e1,true);       // cozinha
            B(5,.45,3,2.6,.9,2.6,0x92400e,true);
            for(const [cx,cz] of [[3.2,3],[6.8,3],[5,1.2],[5,4.8]])B(cx,.28,cz,.6,.55,.6,0x713f12);
            B(-8,.5,-6,3.2,.9,4.4,0x93c5fd,true);B(-10.4,.7,-4,1,1.3,1,0x7c2d12,true);              // cama
            B(-4,.5,-7,.8,1,.8,0x713f12,true);
            B(-7.5,3.1,-1,9,6.2,.4,0xe7dfcf,true);                                                   // divisória
            B(counter.x,.45,counter.z,3,.9,1.4,0x92400e,true);B(counter.x,1.0,counter.z-.1,.9,.12,.6,0x38bdf8,false,true);
            break;
        case 'luxo':
            B(0,.03,0,16,.05,12,0x7f1d1d);
            B(-8,.9,3,2.6,1.1,3.2,0x0f0f10,true);B(-8,1.55,1.6,2.4,.12,.9,0xf8fafc);                // piano
            B(5,.45,-2,4.4,.9,2.6,0x166534,true);B(5,.95,-2,4.2,.1,2.4,0x15803d);                    // sinuca
            B(0,3.2,10.3,17,5,.6,0x57534e,true);B(0,.8,8,13,1.6,1.4,0x1c1917,true);                 // bar
            for(let i=0;i<6;i++)B(-5+i*2,.45,6.3,.55,.9,.55,0xca8a04);
            B(-9,.5,-3,2.4,1,5,0x1e3a8a,true);B(9,.5,-7,2.4,1,4,0x1e3a8a,true);
            for(const [cx,cz] of [[-6,-6],[6,6],[-6,6],[6,-6]])B(cx,3.1,cz,.9,6.2,.9,0xf5f5f4,true);
            B(0,5.5,0,3.6,.25,3.6,0xfde68a,false,true);                                              // lustre
            B(counter.x,.55,counter.z,1.2,1.1,1.2,0xfacc15);
            break;
        case 'garagem':
            for(const x of [-4,5]){B(x,.2,3,5.6,.4,3.2,0x78716c);B(x,.75,3,4.4,.8,2.2,x<0?0x2563eb:0xdc2626,true);B(x,1.4,3,2.4,.6,1.8,0x0f172a);}
            B(-10,.55,3,2,1.1,9,0x334155,true);B(-10,1.2,3,2.2,.15,9,0x64748b);
            B(9.5,1.5,7,1.4,3,6,0x475569,true);for(let i=0;i<3;i++)B(9.5,.6+i*.9,7,1.5,.1,6,0xf97316);
            for(const z of [-4,-2.6])B(9.8,.5,z,.9,1,.9,0x1d4ed8,true);                                 // tambores
            B(-7,.5,-6,2.2,1,1.2,0xdc2626,true);                                                         // caixa de ferramentas
            B(counter.x,.8,counter.z,2.6,.1,1.4,0xfacc15,false,true);
            break;
        case 'restaurante':
            B(0,.55,8.4,13,1.1,1.8,0x7f1d1d,true);B(0,1.15,8.4,13.4,.14,2.0,0xfef3c7);               // passa-pratos
            B(0,3.2,10.4,13,5,.5,0x9a3412);
            for(let i=0;i<7;i++)B(-6+i*2,.55,5.9,.55,1.1,.55,0xdc2626);                               // banquetas
            B(0,.55,6.9,13,1.1,1.4,0xf5f5f4,true);                                                      // balcão
            for(const [bx,bz] of [[-8.5,-2],[-8.5,-6.5],[8.5,-2],[8.5,-6.5]]){
                B(bx,.5,bz,2.4,.95,1.8,0xf5f5f4,true);B(bx+(bx<0?-1.5:1.5),.45,bz,.7,.9,2,0xb91c1c);
                B(bx+(bx<0?1.5:-1.5),.45,bz,.7,.9,2,0xb91c1c);}
            B(0,.45,-2,2.6,.9,2.6,0xf5f5f4,true);
            B(counter.x,1.2,counter.z-.3,1.2,.12,.8,0xfde047,false,true);
            break;
        case 'taxi':
            B(0,.55,5,5.2,1.1,1.8,0x78350f,true);B(0,1.2,5,.9,.3,.9,0xfacc15,false,true);              // mesa + rádio
            B(0,3.4,10.4,9,3.4,.25,0x0f172a);for(let i=0;i<6;i++)B(-3.5+i*1.4,3.2,10.25,.5,.5,.12,[0xfacc15,0xef4444,0x22c55e][i%3],false,true);
            B(-8,3.4,10.4,6,3.6,.2,0x1e3a8a);B(-8,3.4,10.28,5.4,3,.1,0x38bdf8,false,true);             // mapa da cidade
            for(const x of [-8,8])B(x,.4,-3,.8,.8,6,0x4b5563,true);                                      // bancos de espera
            B(9.5,1,6,.9,2,.9,0x38bdf8,true);B(-10,.5,7,1.2,1,1.2,0x166534,true);
            B(7,.55,1,3.2,1.1,1.4,0x78350f,true);                                                         // quadro de chaves
            break;
        case 'oficina':
            for(const x of [-3,6]){B(x,.25,-1,6,.5,3.4,0x57534e);B(x,.9,-1,4.4,.9,2.2,x<0?0xeab308:0x16a34a,true);}
            B(-9.5,.55,-4,2,1.1,9,0x334155,true);B(10,1.5,2,1.4,3,7,0x475569,true);
            for(let i=0;i<3;i++)B(10,.6+i*.9,2,1.5,.1,7,0x64748b);
            for(let i=0;i<4;i++)B(-9.5,.3+i*.6,6,1.4,.6,1.4,0x111827,i===0);                             // pilha de pneus
            B(2,.4,8,2,.8,1.6,0xdc2626,true);B(counter.x,.55,counter.z,3.4,1.1,1.6,0x1e293b,true);
            break;
        case 'concessionaria':
            for(const [x,z,c] of [[-6,3,0xdc2626],[0,5,0x2563eb],[6,3,0xfacc15]]){
                B(x,.18,z,5.4,.36,3.4,0xf8fafc);B(x,.8,z,4.2,.8,2.0,c,true);B(x,1.4,z,2.2,.6,1.7,0x0f172a);
                B(x,2.1,z+2,1.4,.8,.1,0x0f172a);}
            B(counter.x,.6,counter.z,4,1.2,1.6,0x0f172a,true);B(counter.x,1.3,counter.z,.8,.3,.5,0x38bdf8,false,true);
            B(-9,1.1,-6,.5,2.2,5,0x7dd3fc);B(0,3.2,10.5,16,3.6,.2,0x0f172a);
            break;
        case 'loja':
            for(const x of [-4,1.5,7]){B(x,1.05,5,1.2,2.1,7,0xa8a29e,true);
                for(let k=0;k<4;k++)B(x,.35+k*.55,5,1.3,.18,6.6,[0xef4444,0x22c55e,0xfacc15,0x3b82f6][(k+x)%4|0]);}
            B(10.8,1.4,2,.9,2.8,9,0x22d3ee,true,true);B(10.4,1.4,2,.4,2.6,8.6,0xe0f2fe);                 // geladeiras
            B(counter.x,.55,counter.z,4,1.1,1.4,0x334155,true);B(counter.x,1.2,counter.z,.8,.3,.6,0x22c55e,false,true);
            break;
        case 'hospital':
            // Enfermaria: 3 leitos com cortina, monitor e soro.
            for(const x of [-8,-2.5,3]){
                B(x,.45,8.5,2.4,.9,4,0xf8fafc,true);B(x,1.0,7.2,2.2,.25,1.2,0x93c5fd);          // leito + travesseiro
                B(x,1.1,9.8,2.4,.5,.4,0x93c5fd);
                B(x+1.5,2.4,8,.12,3.6,4.2,0x60a5fa);                                            // cortina
                B(x-1.0,1.4,10.0,.55,.45,.25,0x0f172a,false,false);B(x-1.0,1.4,9.86,.4,.3,.05,0x22c55e,false,true); // monitor
                B(x+1.0,1.8,6.6,.08,2.2,.08,0xcbd5e1);B(x+1.0,2.9,6.6,.35,.5,.2,0xe0f2fe);      // suporte de soro
            }
            // Recepção + cadeiras de espera + totem de senha.
            B(counter.x,.6,counter.z,6.4,1.2,1.7,0xe2e8f0,true);B(counter.x,1.35,counter.z,1,.3,.6,0x22d3ee,false,true);
            for(const x of [-8,-6.6,-5.2])B(x,.35,-5.5,1.1,.7,1.0,0x2563eb,true);
            B(-6.6,.5,-8.2,3.6,.12,.3,0x1e3a8a);
            B(5.8,1.1,-4.2,.6,2.2,.6,0x0ea5e9,true,true);
            // Sala de raio-X (canto) e maca de emergência.
            B(9,.5,-6,2,1,1,0xcbd5e1,true);B(9,1.6,-6,1.6,.2,2.6,0xcbd5e1);B(9.0,2.8,-6,.3,1.6,.3,0x64748b);
            B(8.6,1.5,-3.2,2.6,.9,.3,0x93c5fd,true,true);
            for(const x of [-9.6,9.6])B(x,.4,-1.8,.8,.8,3.2,0x93c5fd,true);                    // macas
            B(-9.6,.95,-1.8,.8,.12,3.0,0xef4444);
            B(0,4.2,10.4,8,.1,.1,0xef4444,false,true);B(0,3.0,10.4,.8,.1,.1,0xef4444,false,true);
            B(-3,3.9,0,2.6,.5,.12,0x22c55e,false,true);B(3,3.9,0,2.6,.5,.12,0x38bdf8,false,true);  // placas de corredor
            break;
        case 'delegacia':
            // Balcão e mesa de despacho.
            B(counter.x,.6,counter.z,9,1.2,1.7,0x1e293b,true);B(counter.x,2.3,counter.z,9,2,.12,0x7dd3fc);
            // CADEIA: três celas com grades, beliche e vaso.
            for(const cx of [-9.4,-5.4,-1.4]){
                for(let i=0;i<10;i++)B(cx-1.8+i*.4,2.2,6.2,.1,4.4,.1,0x111827);
                B(cx,.1,6.2,4,.2,.14,0x111827);B(cx,4.3,6.2,4,.16,.14,0x111827);
                B(cx,2.2,10.4,4,4.4,.3,0x374151,true);
                B(cx-1.2,.55,9.2,1.4,.5,2.2,0x6b7280,true);B(cx-1.2,1.35,9.2,1.4,.4,2.2,0x57534e,true);  // beliche
                B(cx+1.3,.4,9.9,.6,.8,.6,0xe5e7eb,true);                                                  // vaso
                B(cx+1.9,2,6.2,.16,4,.2,0x0b0f14);                                                         // divisória
            }
            B(-3.4,.1,6.2,.1,.2,.1,0x0b0f14);
            B(-1.4+2.3,1.1,6.0,.5,.3,.2,0xfacc15,false,true);                                          // placa CADEIA
            B(8,2.6,10.5,6,3,.15,0x92400e);B(8,2.6,10.4,5.4,2.4,.1,0xfde68a,false,true);                  // quadro de procurados
            // Mesas de delegados e arquivo.
            B(8,.4,-4,5,.8,.9,0x4b5563,true);B(-3,.4,-5,.8,.8,.8,0x1d4ed8,true);
            B(5,.4,2,2.2,.8,1.0,0x4b5563,true);B(5,.95,2,.5,.3,.4,0x0f172a,false,true);
            B(10.9,1.1,-1,.6,2.2,3,0x6b7280,true);
            break;
        case 'transportadora':
            for(const [x,z,h] of [[-8,5,2],[-8,8,3],[-5,8,1.6],[9,-4,3],[9,-1,1.6]]){
                B(x,h/2,z,2.6,h,2.6,0x92400e,true);}
            B(-1,.45,2,2.2,.9,3.4,0xf59e0b,true);B(-1,1.3,1.4,.2,2,.2,0x111827);                        // empilhadeira
            B(counter.x,.55,counter.z,3.6,1.1,1.6,0x57534e,true);B(counter.x,1.2,counter.z-.4,1.2,.12,.7,0xfde047,false,true);
            B(0,3.4,10.4,10,3,.2,0x374151);B(-3,3.6,10.28,3.2,1.6,.1,0xfde68a,false,true);
            break;
        case 'clube':
            for(const x of [-5.5,-1.8]){B(x,.7,-1,1.3,1.4,2.6,0xdc2626,true);B(x,1.4,-2,1.2,.9,.5,0x111827);B(x,1.4,0.3,1.2,.1,.8,0x0b0f14,false,true);}
            B(counter.x,.55,counter.z,6,1.1,1.5,0x27272a,true);B(counter.x,1.15,counter.z,5.6,.12,1.2,0xf97316,false,true);
            B(-2,3.5,10.4,11,4,.3,0x0b0f14);B(-2,3.5,10.22,10.2,3.2,.1,0x7dd3fc,false,true);            // telão
            for(let i=0;i<10;i++)B(-7+i*1.4,6,10.3,.7,.7,.12,i%2?0xf8fafc:0x111827,false,true);
            B(-10,1.5,2,.9,3,5,0x44403c,true);for(let k=0;k<3;k++)B(-10,.9+k*.9,2,1,.12,4.6,0xfacc15);
            B(9,.4,-4,2.6,.8,5,0x7f1d1d,true);
            break;
        default:
            B(counter.x,.55,counter.z,3,1.1,1.4,0x334155,true);
        }
        // Marca de atendimento no piso (anel luminoso).
        B(counter.x,.04,counter.z-1.5,1.8,.04,1.2,0xfacc15,false,true);
        return {kind:type,parts,solids,counter,floor:pal[0],wall:pal[1]};
    }

    /** Peças da casca (piso, paredes com vão da porta, teto). */
    static shell(L){
        const p=[];
        const W=L.wall,H=6.2;
        p.push([0,-.14,0,24,.28,22,L.floor,false]);
        p.push([0,H/2,10.8,24,H,.6,W,false]);
        p.push([-11.8,H/2,0,.6,H,22,W,false]);p.push([11.8,H/2,0,.6,H,22,W,false]);
        p.push([-6.7,H/2,-10.8,10,H,.6,W,false]);p.push([6.7,H/2,-10.8,10,H,.6,W,false]);
        p.push([0,H-.3+.35,0,24,.35,22,0xf1f5f9,false]);
        p.push([0,5.4,-10.8,3.9,1.6,.6,W,false]);                    // verga acima da porta
        const trim=DriverInteriorFinishes.style(L.kind).trim;
        p.push([0,.11,10.45,23.2,.22,.12,trim,false]);
        p.push([-11.43,.11,0,.12,.22,21.2,trim,false]);p.push([11.43,.11,0,.12,.22,21.2,trim,false]);
        p.push([-6.7,.11,-10.45,9.8,.22,.12,trim,false]);p.push([6.7,.11,-10.45,9.8,.22,.12,trim,false]);
        p.push([0,.015,-8.8,3.2,.02,1.6,0x324c43,false]);           // capacho da saída
        return p;
    }

    // -------------------------------------------------------------- registro
    static register(city,place,index){
        const sx=this.BASE_X+index*this.SPACING,sz=this.BASE_Z;
        const L=this.layout(place.type);
        place.inside={x:sx,z:sz};
        place.interior={
            id:place.id,name:place.name,kind:place.type,r94:true,placeId:place.id,
            door:{x:place.door.x,z:place.door.z},outPos:{x:place.out.x,z:place.out.z},
            inside:{x:sx,z:sz},exit:{x:sx,z:sz-8.8},
            counter:{x:sx+L.counter.x,z:sz+L.counter.z,label:L.counter.label}
        };
        city.interiors=city.interiors.filter(p=>p.id!==place.id);
        city.interiors.push(place.interior);
        return place.interior;
    }
    static unregisterAll(city){
        if(!Array.isArray(city?.interiors))return;
        for(const room of city.interiors)if(room.r94)this.leave(city,room);
        city.interiors=city.interiors.filter(room=>!room.r94);
    }

    // ----------------------------------------------------- carga sob demanda
    static enter(city,interior){
        if(!interior?.r94||interior.r94Loaded||!city?.cityGroup||typeof THREE==='undefined')return false;
        // Apenas um interior detalhado por vez.
        for(const other of city.interiors)if(other.r94Loaded)this.leave(city,other);
        const L=this.layout(interior.kind);
        const sx=interior.inside.x,sz=interior.inside.z;
        const group=new THREE.Group();group.name='r94-interior-'+interior.id;
        group.userData.interiorLoadedOnlyWhenInside=true;
        const finishes=DriverInteriorFinishes;
        const style=finishes.style(interior.kind);
        const abs=[...this.shell(L),...L.parts,...finishes.details(interior.kind)]
            .map(([x,y,z,...dimensions])=>[sx+x,y,sz+z,...dimensions]);
        if(!this.roomMaterials){
            this.roomMaterials=[new THREE.MeshLambertMaterial({color:0xd0d0d0}),
                new THREE.MeshBasicMaterial({color:0xffffff})];
            for(const material of this.roomMaterials)material.userData.driverSharedMaterial=true;
        }
        const meshes=typeof DriverSpecialStructures!=='undefined'?
            DriverSpecialStructures.pack(group,abs,'r94-room-'+interior.id,this.roomMaterials):[];
        if(meshes[0] && typeof DriverSectorVisibility!=='undefined')
            DriverSectorVisibility.registerRoom(interior,meshes[0],abs);
        finishes.addFloor(group,L,style,sx,sz);
        finishes.addSigns(group,interior.name||L.counter.label,interior.kind,style,sx,sz);
        finishes.addWheels(group,interior.kind,sx,sz);
        const light=new THREE.PointLight(style.light,.52,25);
        light.position.set(sx,4.85,sz);group.add(light);
        city.cityGroup.add(group);
        const boxes=L.solids.map(([x,z,w,d])=>({minX:sx+x-w/2,maxX:sx+x+w/2,
            minZ:sz+z-d/2,maxZ:sz+z+d/2,r94Furniture:interior.id}));
        for(const b of boxes)city.buildingBoxes.push(b);
        if(city._spatialCollisions)city._spatialCollisions.boxes=null;
        interior.r94Group=group;interior.r94Meshes=meshes;interior.r94Boxes=boxes;
        interior.r94Loaded=true;
        if(interior.kind==='delegacia'&&typeof DriverGame!=='undefined'&&DriverGame.openWorld?.jailed)
            this.syncPrisoners(DriverGame.openWorld);
        return true;
    }
    static leave(city,interior){
        if(!interior?.r94Loaded)return false;
        if(interior.r94Group)this.disposeGroup(interior.r94Group);
        if(interior.r94Boxes&&Array.isArray(city.buildingBoxes))
            city.buildingBoxes=city.buildingBoxes.filter(b=>!interior.r94Boxes.includes(b));
        if(city?._spatialCollisions)city._spatialCollisions.boxes=null;
        interior.r94Group=null;interior.r94Meshes=null;interior.r94Boxes=null;
        interior.renderShell=null;
        interior.r94Loaded=false;
        return true;
    }
    static disposeGroup(group){
        group.parent?.remove(group);
        if(typeof GPUResourceUtils!=='undefined'){
            GPUResourceUtils.disposeSubtree(group);
            return;
        }
        const geometries=new Set(),materials=new Set(),textures=new Set();
        group.traverse(object=>{
            if(object.geometry)geometries.add(object.geometry);
            for(const material of [object.material].flat()){
                if(!material||material.userData?.driverSharedMaterial)continue;
                materials.add(material);
                if(material.map)textures.add(material.map);
            }
        });
        for(const geometry of geometries)geometry.dispose();
        for(const material of materials)material.dispose();
        for(const texture of textures)texture.dispose();
    }
    /** Colisão dos cômodos R94: paredes + móveis. null = ponto não é de um cômodo R94. */
    static blocked(city,x,z,radius=.55){
        const list=city?.interiors;if(!Array.isArray(list))return null;
        const room=list.find(p=>p.r94&&Math.abs(x-p.inside.x)<12.5&&Math.abs(z-p.inside.z)<11.5);
        if(!room)return null;
        if(Math.abs(x-room.inside.x)+radius>=11.4||Math.abs(z-room.inside.z)+radius>=10.4)return true;
        for(const b of room.r94Boxes||[])
            if(x>b.minX-radius&&x<b.maxX+radius&&z>b.minZ-radius&&z<b.maxZ+radius)return true;
        return false;
    }
    /** Presos visíveis nas celas da delegacia (até 3), conforme os suspeitos detidos. */
    static syncPrisoners(ow){
        const g=ow.game,city=g.city;
        const room=(city?.interiors||[]).find(i=>i.r94&&i.kind==='delegacia');
        if(!room?.r94Loaded||!room.r94Group||typeof THREE==='undefined')return;
        const n=Math.min(3,ow.jailed||0);
        const prisoners=room.r94Group.children.filter(o=>o.name==='r94-prisoner');
        if(prisoners.length===n)return;
        for(const prisoner of prisoners)this.disposeGroup(prisoner);
        const cells=[-9.4,-5.4,-1.4],suits=[0xea580c,0xea580c,0xea580c];
        for(let i=0;i<n;i++){
            const grp=new THREE.Group();grp.name='r94-prisoner';
            const body=new THREE.Mesh(new THREE.BoxGeometry(.5,.9,.3),new THREE.MeshLambertMaterial({color:suits[i]}));
            body.position.y=1.0;
            const head=new THREE.Mesh(new THREE.BoxGeometry(.3,.3,.3),new THREE.MeshLambertMaterial({color:0xfdba74}));
            head.position.y=1.65;
            const legs=new THREE.Mesh(new THREE.BoxGeometry(.4,.55,.25),new THREE.MeshLambertMaterial({color:0xc2410c}));
            legs.position.y=.3;
            grp.add(body,head,legs);
            grp.position.set(room.inside.x+cells[i]+.3,0,room.inside.z+8.3);
            grp.rotation.y=Math.PI;
            room.r94Group.add(grp);
        }
    }
    static nearCounter(interior,pos,radius=3.4){
        return !!interior?.counter&&Math.hypot(pos.x-interior.counter.x,pos.z-interior.counter.z)<=radius;
    }
}
if(typeof module!=='undefined'&&module.exports)module.exports=DriverPlaceInteriorsR94;
