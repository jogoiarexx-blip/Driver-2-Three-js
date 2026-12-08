/** Distritos originais de Havana ao norte da malha central. */
class DriverHavanaOuterStreets extends DriverOuterStreetNetwork {
    static AXES=[-320,-240,-160,-80,0,80,160,240,320];
    static CROSS_STREETS=[480,560,640,720];
    static COLORS=[0xe7ac83,0xe9cc92,0x93bbab,0xb1bacd];

    static districtAt(x){
        return x<-80?'BAIRRO DAS VARANDAS':x<80?'PRAÇA DAS PALMEIRAS':'PÁTIO DOS ARMAZÉNS';
    }

    static candidates(){
        const edges=[];
        for(const x of this.AXES)
            for(let z=400;z<720;z+=80)edges.push([{x,z},{x,z:z+80}]);
        for(const z of this.CROSS_STREETS)
            for(let x=-320;x<320;x+=80)edges.push([{x,z},{x:x+80,z}]);
        return edges;
    }

    static build(city){
        const edges=this.connectedEdges(city,this.candidates(),this.AXES);
        const {roadParts,junctions}=this.pave(edges);
        city.outerStreets={edges,junctions};
        const b=city.worldTerrain,z0=this.START_Z;
        DriverSpecialStructures.pack(city.cityGroup,[
            [(b.minX+b.maxX)/2,.001,(b.maxZ+z0)/2,b.maxX-b.minX,
                .004,b.maxZ-z0,0xa9a27c]
        ],'havana-north-ground');
        DriverSpecialStructures.pack(city.cityGroup,roadParts,'havana-north-streets');

        for(const blockZ of [520,600,680]){
            const buildings=[],plazas=[],warehouses=[];
            for(let x=-280;x<320;x+=80){
                const north={x:x-40,z:blockZ+40},east={x:x+40,z:blockZ+40};
                const south={x:x-40,z:blockZ-40},corner={x:x+40,z:blockZ-40};
                if(![[north,east],[south,corner],[south,north],[corner,east]]
                    .every(([a,b])=>edges.has(this.edgeKey(a,b))))continue;

                const parts=x<-80?buildings:x<80?plazas:warehouses;
                parts.push([x,.175,blockZ,50,.35,50,0xc5b18d]);
                city.sidewalkGrid.add(x+':'+blockZ);
                if(x<-80)this.houses(city,parts,x,blockZ);
                else if(x<80)this.plaza(city,parts,x,blockZ);
                else this.warehouse(city,parts,x,blockZ);
            }
            DriverSpecialStructures.pack(city.cityGroup,buildings,'havana-varandas-'+blockZ);
            DriverSpecialStructures.pack(city.cityGroup,plazas,'havana-palmeiras-'+blockZ);
            DriverSpecialStructures.pack(city.cityGroup,warehouses,'havana-armazens-'+blockZ);
        }
        if(city._spatialCollisions)city._spatialCollisions.boxes=null;
    }

    static collider(city,x,z,w,d){
        city.buildingBoxes.push({minX:x-w/2,maxX:x+w/2,minZ:z-d/2,maxZ:z+d/2});
    }

    static houses(city,parts,x,z){
        const block=Math.floor((x+280)/80+(z-520)/80);
        for(const [i,offset] of [-11,11].entries()){
            const cx=x+offset,h=6+(block+i)%3,width=18,depth=22;
            const color=this.COLORS[(block*2+i)%this.COLORS.length];
            parts.push([cx,.35+h/2,z,width,h,depth,color],
                [cx,h+.5,z,width+.65,.3,depth+.65,0x995f48],
                [cx,h+.97,z,width-1,.7,depth-2,0xa86c50],
                [cx,3.05,z-11.35,width,.24,.9,0x846d56],
                [cx,3.6,z-11.77,width,.10,.08,0x64524a],
                [cx,1.53,z-11.03,1.9,2.35,.06,0x645044]);
            for(const dx of [-5,0,5]){
                parts.push([cx+dx,4.75,z-11.04,1.35,1.65,.08,0x456c72],
                    [cx+dx-1.11,4.75,z-11.1,.54,1.65,.09,0x466959],
                    [cx+dx+1.11,4.75,z-11.1,.54,1.65,.09,0x466959],
                    [cx+dx,3.34,z-11.77,.09,.60,.09,0x64524a]);
            }
            this.collider(city,cx,z,width,depth);
        }
    }

    static plaza(city,parts,x,z){
        parts.push([x,.37,z,5,.04,47,0xead9b6],
            [x,.37,z,47,.04,5,0xead9b6],
            [x,.405,z,8,.11,8,0xf0dcb7]);
        for(const dx of [-14,14])for(const dz of [-14,14]){
            const px=x+dx,pz=z+dz;
            parts.push([px,.44,pz,11,.16,11,0x79905b],
                [px,2.99,pz,.52,5.3,.52,0x857354],
                [px,5.65,pz,1.45,.62,1.45,0x587859],
                [px,5.63,pz,6.7,.20,.68,0x3c764d],
                [px,5.63,pz,.68,.20,6.7,0x508959],
                [px,.8,pz-6,4.2,.16,.82,0x94674e],
                [px,.57,pz-6,3.8,.31,.54,0x7b7664]);
            this.collider(city,px,pz,.52,.52);
            this.collider(city,px,pz-6,4.2,.82);
        }
    }

    static warehouse(city,parts,x,z){
        const h=7.1,w=36,d=27;
        parts.push([x,.35+h/2,z,w,h,d,0xbf9776],
            [x,7.55,z,w+.65,.25,d+.7,0x635d56],
            [x,7.82,z,w-1,.33,d-3,0x826e61],
            [x,.405,z-18,31,.11,9,0xa09986]);
        for(const dx of [-11,0,11]){
            parts.push([x+dx,2.15,z-d/2-.04,5.5,3.6,.08,0x567971],
                [x+dx,5.55,z-d/2-.05,4.4,1.15,.10,0x809f9f]);
            for(let y=.8;y<3.9;y+=.55)
                parts.push([x+dx,y,z-d/2-.11,5.3,.065,.05,0x6c8e82]);
        }
        this.collider(city,x,z,w,d);
    }
}
