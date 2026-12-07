/** Expansão da malha adaptada do Undercover ao norte da cidade. */
class DriverChicagoOuterStreets {
    static HALF_WIDTH=8;
    static AXES=[-320,-240,-160,-80,0,80,160,240,320];
    static CROSS_STREETS=[480,560,640,720,800,880,960,1040,1120,1200];

    static edgeKey(a,b){
        return a.x<b.x || (a.x===b.x&&a.z<b.z)
            ? a.x+','+a.z+'|'+b.x+','+b.z : b.x+','+b.z+'|'+a.x+','+a.z;
    }

    static candidates(){
        const edges=[];
        for(const x of this.AXES)
            for(let z=400;z<1200;z+=80)edges.push([{x,z},{x,z:z+80}]);
        for(const z of this.CROSS_STREETS)
            for(let x=z<=640?-480:-320;x<320;x+=80)
                edges.push([{x,z},{x:x+80,z}]);
        for(let z=480;z<640;z+=80)edges.push([{x:-480,z},{x:-480,z:z+80}]);
        return edges;
    }

    static clear(city,a,b){
        const width=this.HALF_WIDTH-1;
        const vertical=a.x===b.x;
        return [-width,0,width].every(offset=>DriverRoadGeometry.segmentDrivable(
            city,a.x+(vertical?offset:0),a.z+(vertical?0:offset),
            b.x+(vertical?offset:0),b.z+(vertical?0:offset),1));
    }

    static build(city){
        const remaining=this.candidates().filter(([a,b])=>this.clear(city,a,b));
        const joined=new Set(this.AXES.filter(x=>this.clear(city,{x,z:320},{x,z:400}))
            .map(x=>x+',400'));
        const edges=new Map();
        // Construir apenas trechos com conexão física à cidade existente.
        let connected;
        do{
            connected=false;
            for(const [a,b] of remaining){
                const key=this.edgeKey(a,b),ka=a.x+','+a.z,kb=b.x+','+b.z;
                if(edges.has(key)||(!joined.has(ka)&&!joined.has(kb)))continue;
                edges.set(key,[a,b]);joined.add(ka);joined.add(kb);connected=true;
            }
        }while(connected);

        const roadParts=[],blocks=[],junctions=new Map();
        const half=this.HALF_WIDTH;
        for(const [a,b] of edges.values()){
            const vertical=a.x===b.x;
            const start=vertical?Math.max(420,a.z+half):a.x+half;
            const end=(vertical?b.z:b.x)-half;
            const middle=(start+end)/2,length=end-start;
            const x=vertical?a.x:middle,z=vertical?middle:a.z;
            roadParts.push([x,.012,z,vertical?2*half:length,.016,
                vertical?length:2*half,0x41464c,false]);
            for(let along=start+5;along<end-2;along+=10)
                roadParts.push([vertical?x:along,.025,vertical?along:z,
                    vertical?.18:4,.009,vertical?4:.18,0xc4a858,true]);
            for(const p of [a,b]){
                const key=p.x+','+p.z;
                if(!junctions.has(key)){
                    junctions.set(key,[]);
                    if(p.z>400)roadParts.push([p.x,.012,p.z,2*half,.016,2*half,0x41464c,false]);
                }
                junctions.get(key).push([a,b]);
            }
        }

        // Lotes baixos junto às novas ruas transversais.
        const localEdges=[...edges.values()];
        for(const z of [522,838,1082,1162])for(const x of [-446,-275,-35,123,285]){
            if(!localEdges.some(([a,b])=>this.distance(a,b,x,z)<52) ||
               localEdges.some(([a,b])=>this.distance(a,b,x,z)<30))continue;
            const halfX=11,halfZ=10;
            if(![-halfX,0,halfX].every(dx=>DriverRoadGeometry.segmentDrivable(
                city,x+dx,z-halfZ,x+dx,z+halfZ,1)))continue;
            const h=z===838?6:8;
            blocks.push([x,h/2,z,22,h,20,z===522?0x75645b:0x786f64,false]);
            blocks.push([x,h+.18,z,22.6,.36,20.6,0x49474a,false]);
            for(let offset=-7;offset<=7;offset+=3.5)
                blocks.push([x+offset,h*.58,z-10.02,1.85,1.0,.06,0x90a2aa,false]);
            city.buildingBoxes.push({minX:x-halfX,maxX:x+halfX,minZ:z-halfZ,maxZ:z+halfZ});
        }
        if(city._spatialCollisions)city._spatialCollisions.boxes=null;
        DriverSpecialStructures.pack(city.cityGroup,roadParts,'chicago-outer-streets');
        DriverSpecialStructures.pack(city.cityGroup,blocks,'chicago-outer-blocks');
        city.chicagoOuterStreets={edges,junctions};
    }

    static project(a,b,x,z){
        return {
            x:Math.max(a.x,Math.min(x,b.x)),
            z:Math.max(a.z,Math.min(z,b.z))
        };
    }

    static distance(a,b,x,z){
        const p=this.project(a,b,x,z);
        return Math.hypot(p.x-x,p.z-z);
    }

    static contains(city,x,z){
        const nx=DriverRoadGeometry.nearestAxis(x),nz=DriverRoadGeometry.nearestAxis(z);
        const edges=city.chicagoOuterStreets.junctions.get(nx+','+nz);
        if(!edges)return false;
        for(const [a,b] of edges){
            const p=this.project(a,b,x,z);
            if(Math.max(Math.abs(p.x-x),Math.abs(p.z-z))<=this.HALF_WIDTH)return true;
        }
        return false;
    }

    static snap(city,x,z,radius=60){
        let nearest=null;
        for(const [a,b] of city.chicagoOuterStreets.edges.values()){
            const p=this.project(a,b,x,z),distance=Math.hypot(p.x-x,p.z-z);
            if(distance>=radius||city.isWaterAt(p.x,p.z)||city.isPointBlocked(p.x,p.z,1.4,.3))continue;
            radius=distance;nearest=p;
        }
        return nearest;
    }
}
