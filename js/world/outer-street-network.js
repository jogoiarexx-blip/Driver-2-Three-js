/** Malha viária sobre o terreno a partir da borda norte da grade original. */
class DriverOuterStreetNetwork {
    static HALF_WIDTH=8;
    static START_Z=420;

    static edgeKey(a,b){
        return a.x<b.x || (a.x===b.x&&a.z<b.z)
            ? a.x+','+a.z+'|'+b.x+','+b.z : b.x+','+b.z+'|'+a.x+','+a.z;
    }

    static clear(city,a,b){
        const width=this.HALF_WIDTH-1;
        const vertical=a.x===b.x;
        return [-width,0,width].every(offset=>DriverRoadGeometry.segmentDrivable(
            city,a.x+(vertical?offset:0),a.z+(vertical?0:offset),
            b.x+(vertical?offset:0),b.z+(vertical?0:offset),1));
    }

    static connectedEdges(city,candidates,axes){
        const remaining=candidates.filter(([a,b])=>this.clear(city,a,b));
        const joined=new Set(axes.filter(x=>this.clear(city,{x,z:320},{x,z:400}))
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

        return edges;
    }

    static pave(edges){
        const roadParts=[],junctions=new Map();
        const half=this.HALF_WIDTH;
        for(const [a,b] of edges.values()){
            const vertical=a.x===b.x;
            const start=vertical?Math.max(this.START_Z,a.z+half):a.x+half;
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

        return {edges,junctions,roadParts};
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
        const edges=city.outerStreets.junctions.get(nx+','+nz);
        if(!edges)return false;
        for(const [a,b] of edges){
            const p=this.project(a,b,x,z);
            if(Math.max(Math.abs(p.x-x),Math.abs(p.z-z))<=this.HALF_WIDTH)return true;
        }
        return false;
    }

    static snap(city,x,z,radius=60){
        let nearest=null;
        for(const [a,b] of city.outerStreets.edges.values()){
            const p=this.project(a,b,x,z),distance=Math.hypot(p.x-x,p.z-z);
            if(distance>=radius||city.isWaterAt(p.x,p.z)||city.isPointBlocked(p.x,p.z,1.4,.3))continue;
            radius=distance;nearest=p;
        }
        return nearest;
    }
}
