/**
 * Faixas de pedestre e postes nas quatro cidades.
 * Instancing mantém quatro chamadas principais, independentemente do mapa.
 */
class DriverStreetFurniture {
    static hidePole(prop) {
        if(!prop || prop.type!=='pole' || prop.hidden)return false;
        const dummy=new THREE.Object3D();
        dummy.position.set(0,-1000,0);
        dummy.scale.set(0,0,0);
        dummy.updateMatrix();
        prop.poleMesh.setMatrixAt(prop.instanceIndex,dummy.matrix);
        prop.lampMesh.setMatrixAt(prop.instanceIndex,dummy.matrix);
        prop.armMesh?.setMatrixAt(prop.instanceIndex,dummy.matrix);
        prop.baseMesh?.setMatrixAt(prop.instanceIndex,dummy.matrix);
        prop.poleMesh.instanceMatrix.needsUpdate=true;
        prop.lampMesh.instanceMatrix.needsUpdate=true;
        if(prop.armMesh)prop.armMesh.instanceMatrix.needsUpdate=true;
        if(prop.baseMesh)prop.baseMesh.instanceMatrix.needsUpdate=true;
        if(typeof DriverChicagoNightLights!=='undefined')
            DriverChicagoNightLights.hidePole(prop);
        for(const slot of prop.signSlots||[])DriverSectorInstances.hide(slot);
        prop.hidden=true;
        return true;
    }
    // Uma textura opaca por cidade. Aproveitar os postes existentes evita
    // colunas sobrepostas e dispensa o carregamento do modelo remoto.
    static stopSigns(city, poles) {
        const selected=poles.filter(p=>Math.abs(p.z-16)===80 && (p.x-16)%80===0);
        if(!selected.length)return;
        const canvas=document.createElement('canvas');
        canvas.width=canvas.height=128;
        const ctx=canvas.getContext('2d');
        ctx.fillStyle='#fff6e4';
        ctx.fillRect(0,0,128,128);
        ctx.beginPath();
        for(let i=0;i<8;i++){
            const a=(i+.5)*Math.PI/4;
            ctx.lineTo(64+58*Math.cos(a),64+58*Math.sin(a));
        }
        ctx.closePath();
        ctx.fillStyle='#b31e20';
        ctx.fill();
        ctx.fillStyle='#fff6e4';
        ctx.font='bold 34px sans-serif';
        ctx.textAlign='center';
        ctx.textBaseline='middle';
        ctx.fillText(['rio','havana'].includes(city.preset.id)?'PARE':'STOP',64,65,96);
        const mesh=new THREE.InstancedMesh(new THREE.CircleGeometry(.73,8,Math.PI/8),
            new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(canvas)}),selected.length);
        mesh.name='driver-stop-signs';
        const matrix=new THREE.Matrix4();
        selected.forEach((p,i)=>mesh.setMatrixAt(i,matrix.makeTranslation(p.x,2.86,p.z+.17)));
        const {slots}=DriverSectorInstances.add(city.cityGroup,mesh,240);
        if(slots)selected.forEach((p,i)=>p.signSlots.push(slots[i]));
    }

    static build(city, collectCrosswalks=false) {
        const positions = [];
        const crosswalks = [];
        // R3: postes e faixas não ficam suspensos nos braços do Rio Chicago.
        // Não altera posições de Havana, Vegas, Rio ou da Chicago clássica
        // caso o módulo geográfico não tenha sido carregado.
        const dry=(x,z)=>city?.preset?.id!=='chicago' ||
            typeof DriverChicagoPS1RiverBranches==='undefined' ||
            !city.isWaterAt?.(x,z);
        // Cruzamentos da malha base, sem colocar marcas no canal.
        for (let x=-320; x<=320; x+=80) {
            for (let z=-320; z<=320; z+=80) {
                // Travessia completa: 10 barras ao longo dos 22m de
                // pista. A versão anterior tinha apenas cinco barras no
                // meio da rua, parecendo um risco branco desconectado.
                // Alternar cruzamentos com zebra: evita um tabuleiro
                // branco repetido a cada 80m, como nas capturas antigas.
                if(((x+z)/80)%2===0)for(const sign of [-1,1]) {
                    for(let line=0;line<10;line++) {
                        const offset=(line-4.5)*2.12;
                        const crossZ=z+sign*16.5;
                        // Nunca pintar sobre o canal (z=34..66).
                        if(!(crossZ>31&&crossZ<69) &&
                            dry(x+offset,crossZ))
                            crosswalks.push({x:x+offset,z:crossZ,
                                alongX:true});
                        if(!(z>31&&z<69) &&
                            dry(x+sign*16.5,z+offset))
                            crosswalks.push({x:x+sign*16.5,
                                z:z+offset,alongX:false});
                    }
                }
                // Postes nos cantos externos sem invadir a via.
                // Calçada externa: 16m do eixo (12m de pista e 4m
                // de afastamento). Não posicionar postes no canal.
                const south=z-16;
                const north=z+16;
                const leftZ=south>31&&south<69?north:south;
                const rightZ=north>31&&north<69?south:north;
                if(dry(x-16,leftZ))positions.push([x-16,leftZ]);
                if(dry(x+16,rightZ))positions.push([x+16,rightZ]);
            }
        }
        const obj = new THREE.Object3D();

        const pole = new THREE.InstancedMesh(
            new THREE.CylinderGeometry(0.12,0.15,5.8,6),
            new THREE.MeshLambertMaterial({color:0x64748b}),positions.length
        );
        const bulb = new THREE.InstancedMesh(
            new THREE.BoxGeometry(0.85,0.35,0.85),
            new THREE.MeshBasicMaterial({
                color:city.preset.id==='vegas'?0xfacc15:0xffe4a3
            }),positions.length
        );
        // R50: postes de concreto/metálicos com pedestal e braço
        // horizontal. Geometria compartilhada, sem luzes dinâmicas.
        const base=new THREE.InstancedMesh(
            new THREE.CylinderGeometry(.28,.38,.7,6),
            new THREE.MeshLambertMaterial({color:0x50585d}),positions.length
        );
        const arm=new THREE.InstancedMesh(
            new THREE.BoxGeometry(1.15,.13,.17),
            new THREE.MeshLambertMaterial({color:0x78838a}),positions.length
        );
        for(const mesh of [pole,bulb,base,arm]){
            mesh.frustumCulled=false;
            mesh.castShadow=false;
        }
        positions.forEach(([x,z],i)=>{
            obj.rotation.set(0,0,0);obj.scale.set(1,1,1);
            obj.position.set(x,2.9,z);obj.updateMatrix();pole.setMatrixAt(i,obj.matrix);
            obj.position.set(x,5.85,z);obj.updateMatrix();bulb.setMatrixAt(i,obj.matrix);
            obj.position.set(x,.35,z);obj.updateMatrix();base.setMatrixAt(i,obj.matrix);
            obj.position.set(x+.53,5.65,z);obj.updateMatrix();arm.setMatrixAt(i,obj.matrix);
        });
        pole.instanceMatrix.needsUpdate=true;
        bulb.instanceMatrix.needsUpdate=true;
        base.instanceMatrix.needsUpdate=true;
        arm.instanceMatrix.needsUpdate=true;
        let hardwareSlots=null,lampSlots=null;
        if(typeof DriverSectorInstances!=='undefined'){
            const hardware=DriverSectorInstances.hardware([[pole,0,2.9,0],
                [base,0,.35,0],[arm,.53,5.65,0]],positions);
            hardware.name='street-posts-'+city.preset.id;
            hardwareSlots=DriverSectorInstances.add(city.cityGroup,hardware,240,positions).slots;
            lampSlots=DriverSectorInstances.add(city.cityGroup,bulb,240,positions).slots;
        }
        // Uma referência sem alterar o registro de colisões original.
        if(city?.preset?.id==='chicago'){
            city.streetLampPositions=positions;
            city.streetLampBulb=bulb;
        }
        // Cada parte do poste usa o mesmo índice local dentro do setor.
        const poles=[];
        if(Array.isArray(city.destructibleProps))positions.forEach(([x,z],index)=>{
            const pieces=hardwareSlots?{
                poleMesh:hardwareSlots[index].mesh,lampMesh:lampSlots[index].mesh,
                armMesh:null,baseMesh:null
            }:{poleMesh:pole,lampMesh:bulb,armMesh:arm,baseMesh:base};
            const prop={
                type:'pole',x,z,hit:false,shattered:false,signSlots:[],
                nightIndex:index,instanceIndex:hardwareSlots?.[index].index??index,
                ...pieces,mesh:null
            };
            poles.push(prop);
            city.destructibleProps.push(prop);
        });
        if(hardwareSlots)this.stopSigns(city,poles);

        // Placas regionais abaixo das luminárias, espaçadas para não
        // poluir visualmente o mapa. Sem colisões ou luzes dinâmicas.
        const signPalette={
            chicago:[0x1e3a5f,0xe2e8f0],
            havana:[0xa16207,0xffedd5],
            vegas:[0x581c87,0x22d3ee],
            rio:[0x0f766e,0xfef08a]
        }[city.preset.id]||[0x1e3a5f,0xe2e8f0];
        const selected=positions.filter((_,i)=>i%4===0);
        if(selected.length){
            const board=new THREE.InstancedMesh(
                new THREE.BoxGeometry(2.15,.65,.17),
                new THREE.MeshLambertMaterial({color:signPalette[0]}),
                selected.length
            );
            const stripe=new THREE.InstancedMesh(
                new THREE.BoxGeometry(1.83,.085,.2),
                new THREE.MeshBasicMaterial({color:signPalette[1]}),
                selected.length
            );
            selected.forEach(([x,z],i)=>{
                obj.rotation.set(0,0,0);obj.scale.set(1,1,1);
                obj.position.set(x+1.05,4.82,z);
                obj.updateMatrix();board.setMatrixAt(i,obj.matrix);
                obj.position.set(x+1.05,4.57,z+.04);
                obj.updateMatrix();stripe.setMatrixAt(i,obj.matrix);
            });
            for(const mesh of [board,stripe]){
                mesh.instanceMatrix.needsUpdate=true;
                mesh.frustumCulled=false;
                mesh.castShadow=false;
                mesh.name='street-signs-'+city.preset.id;
                if(typeof DriverSectorInstances!=='undefined'){
                    const {slots}=DriverSectorInstances.add(city.cityGroup,mesh,240);
                    slots?.forEach((slot,i)=>poles[i*4]?.signSlots.push(slot));
                }else city.cityGroup.add(mesh);
            }
        }

        if(!hardwareSlots)for(const mesh of [pole,bulb,base,arm])city.cityGroup.add(mesh);
        if(!collectCrosswalks)this.drawCrosswalks(city,crosswalks,obj);
        return crosswalks;
    }

    static drawCrosswalks(city,crosswalks,obj){
        const stripe = new THREE.InstancedMesh(
            new THREE.PlaneGeometry(.95,2.65),
            new THREE.MeshBasicMaterial({
                color:0xb4b3aa, side: THREE.FrontSide,
                depthWrite: false, polygonOffset:true, polygonOffsetFactor:-2
            }),crosswalks.length
        );
        // Plano em XZ; rotacionar ao redor de Y para cruzamentos leste/oeste.
        if(stripe.geometry && typeof stripe.geometry.rotateX==='function')
            stripe.geometry.rotateX(-Math.PI/2);
        crosswalks.forEach((p,i)=>{
            obj.position.set(p.x,.081,p.z);
            obj.rotation.set(0,p.alongX?0:Math.PI/2,0);
            obj.scale.set(1,1,1);
            obj.updateMatrix();
            stripe.setMatrixAt(i,obj.matrix);
        });
        stripe.instanceMatrix.needsUpdate=true;
        stripe.frustumCulled=false;
        stripe.name='road-crosswalk-zebra';

        stripe.castShadow=false;
        if(typeof DriverSectorInstances!=='undefined')DriverSectorInstances.add(city.cityGroup,stripe,200);
        else city.cityGroup.add(stripe);
    }
}
