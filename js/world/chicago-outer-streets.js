/** Expansão da malha adaptada do Undercover ao norte da cidade. */
class DriverChicagoOuterStreets extends DriverOuterStreetNetwork {
    static AXES=[-320,-240,-160,-80,0,80,160,240,320];
    static CROSS_STREETS=[480,560,640,720,800,880,960,1040,1120,1200];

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

    static build(city){
        const edges=this.connectedEdges(city,this.candidates(),this.AXES);
        const {roadParts,junctions}=this.pave(edges);
        const blocks=[];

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
        city.chicagoOuterStreets=city.outerStreets={edges,junctions};
    }
}
