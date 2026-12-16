/**
 * Driver 2-inspired streets: localized asphalt, painted lane markings,
 * readable intersections and low-poly curbs. All pieces are render-only.
 * Existing grid, bridge, traffic AI, missions and sidewalks are unchanged.
 */
class DriverRoadSurface {
    static STEP=80;
    static ROAD_HALF=12;
    static palette(id){
        return ({
            chicago:{sidewalk:0x777a7c,curb:0xb2b0a6,
                yellow:0xc6ad68,white:0xc8c9c3},
            havana:{sidewalk:0xae967c,curb:0xd1bfa7,
                yellow:0xcab078,white:0xe0d0b0},
            vegas:{sidewalk:0x8d8581,curb:0xc2b0a0,
                yellow:0xc5a768,white:0xcac8c0},
            rio:{sidewalk:0x9d9d96,curb:0xd4c8ae,
                yellow:0xd2b87b,white:0xe0ddd0}
        })[id]||this.palette('chicago');
    }

    // A água R2 é consultada antes de construir a malha: não renderizar
    // asfalto/linhas nos trechos transformados em canais. Os decks reais
    // continuam secos por DriverChicagoPS1RiverBranches.isBridge().
    static dryStreetPoint(city,x,z){
        if(city?.preset?.id!=='chicago' ||
           typeof DriverChicagoPS1RiverBranches==='undefined')
            return true;
        return !city.isWaterAt?.(x,z);
    }

    static laneClear(x,z){
        // Marks never cross the 24m intersection box, and painted
        // lines stop before river/canal (z=34..66).
        const dx=Math.abs(x-Math.round(x/80)*80);
        const dz=Math.abs(z-Math.round(z/80)*80);
        return (dx>18 || dz>18)&&!(z>31&&z<69);
    }

    static buildAsphalt(city){
        const tiles=[];
        let removedWetTiles=0;
        const add=(x,z,w,d,angle=0)=>{
            if(!this.dryStreetPoint(city,x,z)){
                removedWetTiles++;
                return;
            }
            tiles.push({x,y:.020,z,w,d,angle});
        };
        const axes=[];
        for(let n=-320;n<=320;n+=80)axes.push(n);
        // Intersections are ONE square. Road segments end at its edges;
        // no overlapping planes or floating line decals in crossings.
        for(const x of axes)for(const z of axes)
            add(x,z,24,24);
        for(const axis of axes){
            // Two outer stretches reaching the existing city boundary.
            for(const [a,b] of [[-420,-332],[332,420]]){
                const m=(a+b)/2,len=b-a;
                add(axis,m,24,len);
                add(m,axis,24,len,Math.PI/2);
            }
            for(let n=-320;n<320;n+=80){
                const mid=n+40;
                add(axis,mid,24,56);
                add(mid,axis,24,56,Math.PI/2);
            }
        }
        const geometry=new THREE.PlaneGeometry(1,1);
        geometry.rotateX(-Math.PI/2);
        const texture=PS1TextureFactory.createRoadTexture(city.preset.id);
        const material=new THREE.MeshLambertMaterial({
            map:texture,side:THREE.DoubleSide,
            polygonOffset:true,polygonOffsetFactor:-1
        });
        // Gradiente transversal nas pistas. Usar UVs locais mantém a mesma
        // largura aparente inclusive nos trechos rotacionados e no WebP.
        material.onBeforeCompile=shader=>{
            shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',
                `#include <map_fragment>
                 vec2 edge = abs(vUv * 2. - 1.);
                 float blend = 1. - smoothstep(.72, 1., edge.y);
                 float gutter = smoothstep(.76, 1., edge.x);
                 float wear = 1. - smoothstep(.0, .12, abs(abs(edge.x - .47) - .105));
                 diffuseColor.rgb *= vec3(.91,.94,.98) * (1. - blend * (.29*gutter + .105*wear));`);
        };
        if(typeof DriverCityTextures!=='undefined')DriverCityTextures.watch(city,material,'asphalt-'+city.preset.id);
        const mesh=new THREE.InstancedMesh(geometry,material,tiles.length);
        const dummy=new THREE.Object3D();
        tiles.forEach((p,i)=>{
            dummy.position.set(p.x,p.y,p.z);
            dummy.rotation.set(0,p.angle,0);
            dummy.scale.set(p.w,1,p.d);
            dummy.updateMatrix();
            mesh.setMatrixAt(i,dummy.matrix);
        });
        mesh.instanceMatrix.needsUpdate=true;
        mesh.frustumCulled=false;
        mesh.castShadow=false;
        // Iluminação direcional próxima do jogador usa esta pista como receptor.
        mesh.receiveShadow=true;
        mesh.name='driver2-road-asphalt-'+city.preset.id;
        if(typeof DriverSectorInstances!=='undefined')DriverSectorInstances.add(city.cityGroup,mesh,280);
        else city.cityGroup.add(mesh);
        if(city.preset.id==='chicago' &&
            typeof DriverChicagoWetAsphalt!=='undefined')
            DriverChicagoWetAsphalt.install(city,mesh);
        city.roadSurfaceStats={regions:tiles.length,intersectionCount:81,
            paintedInsideIntersections:0,collidersAdded:0,materials:1,
            removedWetTiles};
        return mesh;
    }

    static buildMarkings(city,crosswalks=[]){
        const scheme=this.palette(city.preset.id);
        const yellow=[],white=[];
        const add=(target,x,z,w,d,angle=0,y=.067)=>
            target.push({x,z,w,d,angle,y});
        for(let road=-320;road<=320;road+=80){
            for(let along=-409;along<=409;along+=11){
                // Dashes only between junctions (no yellow bars across
                // intersections or the water).
                const vertical=this.laneClear(road,along) &&
                    this.dryStreetPoint(city,road,along);
                const horizontal=this.laneClear(along,road) &&
                    this.dryStreetPoint(city,along,road);
                if(!vertical&&!horizontal)continue;
                const centerLen=4.35;
                if(vertical)for(const offset of [-.23,.23]){
                    if(this.dryStreetPoint(city,road+offset,along))
                        add(yellow,road+offset,along,.13,centerLen);
                }
                if(horizontal)for(const offset of [-.23,.23]){
                    if(this.dryStreetPoint(city,along,road+offset))
                        add(yellow,along,road+offset,.13,
                            centerLen,Math.PI/2);
                }
                // Worn white roadside paint, separated from curb.
                if(Math.floor(along/11)%3!==0){
                    for(const side of [-1,1]){
                        const vx=road+side*10.85;
                        if(vertical&&this.dryStreetPoint(city,vx,along))
                            add(white,vx,along,.13,3.6);
                        const hz=road+side*10.85;
                        if(horizontal&&this.dryStreetPoint(city,along,hz))
                            add(white,along,hz,.13,3.6,Math.PI/2);
                    }
                }
            }
            // Stop lines sit BEFORE crossings, never on the junction.
            for(let cross=-320;cross<=320;cross+=80){
                for(const sign of [-1,1]){
                    const z=cross+sign*20.8;
                    if(!(z>31&&z<69) &&
                       this.dryStreetPoint(city,road,z))
                        add(white,road,z,21.3,.30,0,.071);
                    const x=cross+sign*20.8;
                    // The same strip across the perpendicular roadway.
                    if(!(road>31&&road<69) &&
                       this.dryStreetPoint(city,x,road))
                        add(white,x,road,.30,21.3,0,.071);
                }
            }
        }
        if(city.roadSurfaceStats)Object.assign(city.roadSurfaceStats,
            {yellowMarks:yellow.length,whiteMarks:white.length});
        if(typeof DriverSectorInstances!=='undefined'){
            const zebras=crosswalks.map(({x,z,alongX})=>({x,z,y:.081,w:.95,d:2.65,
                angle:alongX?0:Math.PI/2}));
            const geometry=new THREE.PlaneGeometry(1,1);
            geometry.rotateX(-Math.PI/2);
            const material=new THREE.MeshBasicMaterial({color:0xffffff,depthWrite:false,
                polygonOffset:true,polygonOffsetFactor:-2});
            const paint=new THREE.InstancedMesh(geometry,material,yellow.length+white.length+zebras.length);
            paint.name='driver2-road-paint';
            paint.userData.crosswalkStripes=zebras.length;
            const dummy=new THREE.Object3D();
            let index=0;
            for(const [items,shade] of [[yellow,scheme.yellow],[white,scheme.white],[zebras,0xb4b3aa]]){
                const color=new THREE.Color(shade);
                for(const p of items){
                    dummy.position.set(p.x,p.y,p.z);
                    dummy.rotation.set(0,p.angle,0);
                    dummy.scale.set(p.w,1,p.d);
                    dummy.updateMatrix();
                    paint.setMatrixAt(index,dummy.matrix);
                    paint.setColorAt(index++,color);
                }
            }
            return DriverSectorInstances.add(city.cityGroup,paint,280).meshes;
        }
        const batches=[];
        const materialColor=[
            new THREE.MeshBasicMaterial({color:scheme.yellow,
                side:THREE.DoubleSide,depthWrite:false,
                polygonOffset:true,polygonOffsetFactor:-2}),
            new THREE.MeshBasicMaterial({color:scheme.white,
                side:THREE.DoubleSide,depthWrite:false,
                polygonOffset:true,polygonOffsetFactor:-2})
        ];
        const geometry=new THREE.PlaneGeometry(1,1);
        geometry.rotateX(-Math.PI/2);
        for(const [index,items] of [yellow,white].entries()){
            const mesh=new THREE.InstancedMesh(
                geometry,materialColor[index],items.length);
            const dummy=new THREE.Object3D();
            items.forEach((p,i)=>{
                dummy.position.set(p.x,p.y,p.z);
                dummy.rotation.set(0,p.angle,0);
                dummy.scale.set(p.w,1,p.d);
                dummy.updateMatrix();
                mesh.setMatrixAt(i,dummy.matrix);
            });
            mesh.instanceMatrix.needsUpdate=true;
            mesh.frustumCulled=false;
            mesh.castShadow=false;
            mesh.name=index?'driver2-road-white':'driver2-road-yellow';
            city.cityGroup.add(mesh);
            batches.push(mesh);
        }
        return batches;
    }

    static buildCurbs(city,blocks){
        if(!blocks?.length)return null;
        const shade=this.palette(city.preset.id);
        const pieces=[];
        for(const {x,z} of blocks){
            // Existing slab is 50x.35x50, top y=.35. The thin lip
            // has no collider and does not obstruct park, garage,
            // mission triggers or Tanner on foot.
            for(const s of [-1,1]){
                pieces.push({x:x+s*24.89,y:.19,z,
                    w:.22,h:.38,d:49.8});
                pieces.push({x,y:.19,z:z+s*24.89,
                    w:49.8,h:.38,d:.22});
            }
        }
        const geometry=new THREE.BoxGeometry(1,1,1);
        const chicagoCurb=city.preset.id==='chicago' &&
            typeof DriverChicagoStreetTextures!=='undefined'?
            DriverChicagoStreetTextures.createCurbTexture():null;
        const material=new THREE.MeshLambertMaterial({
            color:chicagoCurb?0xffffff:shade.curb,
            ...(chicagoCurb?{map:chicagoCurb}:{})
        });
        if(chicagoCurb&&typeof DriverCityTextures!=='undefined')DriverCityTextures.watch(city,material,'curb-chicago');
        const mesh=new THREE.InstancedMesh(geometry,material,pieces.length);
        const dummy=new THREE.Object3D();
        pieces.forEach((piece,i)=>{
            dummy.position.set(piece.x,piece.y,piece.z);
            dummy.rotation.set(0,0,0);
            dummy.scale.set(piece.w,piece.h,piece.d);
            dummy.updateMatrix();
            mesh.setMatrixAt(i,dummy.matrix);
        });
        mesh.instanceMatrix.needsUpdate=true;
        mesh.frustumCulled=false;
        mesh.castShadow=false;
        mesh.name='driver2-stone-curbs-'+city.preset.id;
        if(typeof DriverSectorInstances!=='undefined')DriverSectorInstances.add(city.cityGroup,mesh,240);
        else city.cityGroup.add(mesh);
        return mesh;
    }
}
