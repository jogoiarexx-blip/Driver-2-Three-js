/**
 * Per-chunk conservative world-space frustum spheres for instanced buildings.
 * Three r128 uses geometry.boundingSphere (NOT per-instance matrices) for
 * InstancedMesh. Each registered district therefore owns one BoxGeometry
 * with an aggregate bounding sphere shared by FAR and NEAR base geometry.
 *
 * Bounds are deliberately oversized to include balconies, rooftop objects,
 * roof treatments and all four faces without popping during camera motion.
 */
class DriverDistrictVisibility {
    static bounds(buildings, {side=30,roof=15,below=2}={}) {
        if(!buildings?.length)return null;
        let x1=Infinity,x2=-Infinity,z1=Infinity,z2=-Infinity,y2=-Infinity;
        for(const b of buildings){
            if(![b.x,b.z,b.height].every(Number.isFinite))return null;
            x1=Math.min(x1,b.x-side);
            x2=Math.max(x2,b.x+side);
            z1=Math.min(z1,b.z-side);
            z2=Math.max(z2,b.z+side);
            y2=Math.max(y2,Math.max(0,b.height)+roof);
        }
        const centerX=(x1+x2)*.5,centerY=(y2-below)*.5;
        const centerZ=(z1+z2)*.5;
        const radius=Math.hypot(x2-x1,y2+below,z2-z1)*.5+2;
        return {x:centerX,y:centerY,z:centerZ,radius};
    }

    static makeGeometry(buildings) {
        const geo=new THREE.BoxGeometry(38,1,38);
        if(typeof THREE.Sphere==='function'&&
           typeof THREE.Vector3==='function'){
            const b=this.bounds(buildings);
            if(b)geo.boundingSphere=new THREE.Sphere(
                new THREE.Vector3(b.x,b.y,b.z),b.radius);
        }
        return geo;
    }

    static cull(mesh, buildings, extra=15) {
        if(!mesh||typeof THREE.Sphere!=='function'||
           typeof THREE.Vector3!=='function'){
            if(mesh)mesh.frustumCulled=false;
            return false;
        }
        const b=this.bounds(buildings,{side:30,roof:extra,below:2});
        if(!b){mesh.frustumCulled=false;return false;}
        // This geometry is not shared between unrelated chunks.
        mesh.geometry.boundingSphere=new THREE.Sphere(
            new THREE.Vector3(b.x,b.y,b.z),b.radius);
        mesh.frustumCulled=true;
        return true;
    }
}

/** Temporary main-camera visibility for static, world-aligned sector batches. */
class DriverSectorVisibility {
    constructor(){
        this.frustum=new THREE.Frustum();
        this.matrix=new THREE.Matrix4();
        this.identity=new THREE.Matrix4();
        this.eye=new THREE.Vector3();
        this.actorSphere=new THREE.Sphere();
        this.actorBox=new THREE.Box3();
        this.actorSize=new THREE.Vector3();
        this.lightView=new THREE.Matrix4();
        this.lightEye=new THREE.Vector3();
        this.lightTarget=new THREE.Vector3();
        this.lightFrustum=new THREE.Frustum();
        this.actorsEnabled=true;
        this.faces=[];
        this.hidden=[];
        this.stats={tested:0,outside:0,occluded:0,faces:0};
        this.enabled=true;
    }

    // Project the entire target box onto a plane just inside a solid facade.
    // Extrema of each ratio occur at one of the two depth endpoints.
    static covered(box,f,e){
        const a=f.axis,u=f.across;
        const d1=(box.min[a]-e[a])/f.delta,d2=(box.max[a]-e[a])/f.delta;
        if(!(d1>1 && d2>1))return false;
        const l=box.min[u]-e[u],r=box.max[u]-e[u];
        if(!(Math.min(l/d1,l/d2)>f.left && Math.max(r/d1,r/d2)<f.right))return false;
        const b=box.min.y-e.y,t=box.max.y-e.y;
        return Math.min(b/d1,b/d2)>f.bottom && Math.max(t/d1,t/d2)<f.top;
    }

    static registerRoom(place,mesh,parts){
        if(!mesh.isInstancedMesh)return;
        // Both shell builders start with the floor, then five wall slabs.
        // Keeping the two entrance slabs separate preserves the open doorway.
        const walls=[];
        for(const [x,y,z,w,h,d] of parts.slice(1,6)){
            if(h<5 || Math.min(w,d)>.7 || Math.max(w,d)<5)continue;
            walls.push({x,z,baseY:y-h/2,height:h,width:w,depth:d});
        }
        place.renderShell={mesh,walls};
    }

    opaque(mesh,camera){
        const mat=mesh?.material;
        return mesh?.visible && camera.layers.test(mesh.layers) && mat?.visible &&
            !mat.transparent && mat.opacity===1 && !mat.alphaTest && mat.depthWrite &&
            mat.colorWrite && !mat.wireframe && !mat.clippingPlanes?.length;
    }

    collectWalls(city,camera,clearance){
        const e=this.eye;
        for(const room of city.interiors||[]){
            const shell=room.renderShell;
            if(!shell || Math.abs(room.inside.x-e.x)>30 || Math.abs(room.inside.z-e.z)>30)continue;
            const mesh=shell.mesh,parent=mesh.parent;
            if(parent!==city.cityGroup && (!parent?.visible || parent.parent!==city.cityGroup ||
               !this.aligned(parent)))continue;
            if(!this.opaque(mesh,camera) || !this.aligned(mesh))continue;
            for(const b of shell.walls){
                if(b.width>b.depth)this.addFace(b,'z','x',b.depth/2,b.width/2,clearance);
                else this.addFace(b,'x','z',b.width/2,b.depth/2,clearance);
            }
        }
        this.stats.wallFaces=this.stats.faces;
        for(const mesh of city.solidShells||[]){
            if(mesh.parent!==city.cityGroup || !this.opaque(mesh,camera) ||
               mesh.geometry.type!=='BoxGeometry' || mesh.quaternion.w!==1 ||
               !mesh.matrixAutoUpdate || mesh.scale.x!==1 || mesh.scale.y!==1 || mesh.scale.z!==1)continue;
            const {x,y,z}=mesh.position;
            if((x-e.x)**2+(z-e.z)**2>120*120)continue;
            const {width,height,depth}=mesh.geometry.parameters;
            const b={x,z,height,baseY:y-height/2};
            this.addFace(b,'x','z',width/2,depth/2,clearance);
            this.addFace(b,'z','x',depth/2,width/2,clearance);
        }
    }

    addFace(b,axis,across,half,span,clearance){
        const e=this.eye,offset=b[axis]-e[axis];
        if(!(Math.abs(offset)>half+clearance && half>0 && span>1 && b.height>2))return;
        const n=this.stats.faces;
        if(n>=16)return;
        const f=this.faces[n] ||= {};
        f.axis=axis;
        f.across=across;
        f.delta=offset-Math.sign(offset)*Math.max(0,half-.5);
        f.left=b[across]-e[across]-span+.5;
        f.right=b[across]-e[across]+span-.5;
        f.bottom=(b.baseY??.35)-e.y+.25;
        f.top=f.bottom+b.height-.5;
        this.stats.faces++;
    }

    aligned(o){
        if(!o.matrixAutoUpdate)return o.matrix.equals(this.identity);
        return o.position.lengthSq()===0 && o.quaternion.w===1 &&
            o.scale.x===1 && o.scale.y===1 && o.scale.z===1;
    }

    collect(city,camera){
        const e=this.eye;
        // Maximum distance to a near-plane corner for a symmetric perspective.
        const m=camera.projectionMatrix.elements;
        const clearance=camera.near*Math.hypot(1,1/m[0],1/m[5])+1;
        this.collectWalls(city,camera,clearance);
        for(const entry of city.districtLOD?.entries||[]){
            const group=entry.near;
            if(!group?.visible || group.parent!==city.cityGroup || !this.aligned(group))continue;
            const mesh=group.children.find(o=>o.name.startsWith('district-facades-'));
            if(!this.opaque(mesh,camera) || !this.aligned(mesh))continue;
            const buildings=city.districtChunks.get(entry.id)?.buildings;
            if(!buildings || mesh.userData.driverAtlasParts!==buildings.length)continue;
            for(const b of buildings){
                const dx=b.x-e.x,dz=b.z-e.z;
                if(dx*dx+dz*dz>120*120)continue;
                const w=(b.width||38)/2,d=(b.depth||38)/2;
                this.addFace(b,'x','z',w,d,clearance);
                this.addFace(b,'z','x',d,w,clearance);
                if(this.stats.faces>=16)return;
            }
        }
    }

    apply(city,camera){
        this.stats.actorsTested=this.stats.actorsOutside=this.stats.actorsOccluded=0;
        this.stats.vehiclesHidden=this.stats.pedestriansHidden=this.stats.shadowKept=0;
        const s=this.stats;
        s.wallFaces=s.roomBatchesHidden=0;
        s.tested=s.outside=s.occluded=s.faces=0;
        if(!this.enabled || !city?.cityGroup?.visible || !camera.isPerspectiveCamera)return;
        city.cityGroup.updateWorldMatrix(true,false);
        if(!city.cityGroup.matrixWorld.equals(this.identity))return;
        camera.updateWorldMatrix(true,false);
        this.eye.setFromMatrixPosition(camera.matrixWorld);
        this.frustum.setFromProjectionMatrix(this.matrix.multiplyMatrices(
            camera.projectionMatrix,camera.matrixWorldInverse));
        const m=camera.projectionMatrix.elements;
        if(!m[8]&&!m[9])this.collect(city,camera);
        for(const mesh of city.cityGroup.children){
            if(!mesh.visible || !mesh.isInstancedMesh || (!mesh.userData.roomBatch && mesh.userData.driverSector==null) ||
               mesh.castShadow || mesh.children.length || !mesh.frustumCulled || !this.aligned(mesh))continue;
            const box=mesh.geometry.boundingBox;
            if(!box || box.isEmpty())continue;
            s.tested++;
            if(!this.frustum.intersectsBox(box))s.outside++;
            else {
                let i=0;
                while(i<s.faces && !DriverSectorVisibility.covered(box,this.faces[i],this.eye))i++;
                if(i===s.faces)continue;
                s.occluded++;
            }
            if(mesh.userData.roomBatch)s.roomBatchesHidden++;
            this.hidden.push(mesh);
            mesh.visible=false;
        }
        return true;
    }

    // The sun can project an off-screen car onto the road in view. Rebuild
    // its volume without changing Three's shadow map or its render camera.
    shadowVolume(game){
        const sun=game.sunLight;
        if(!game.renderer.shadowMap?.enabled || !sun?.castShadow)return null;
        const camera=sun.shadow?.camera;
        if(!camera?.isOrthographicCamera || !sun.target)return undefined;
        sun.getWorldPosition(this.lightEye);
        sun.target.getWorldPosition(this.lightTarget);
        this.lightView.identity().lookAt(this.lightEye,this.lightTarget,camera.up)
            .setPosition(this.lightEye).invert();
        return this.lightFrustum.setFromProjectionMatrix(
            this.matrix.multiplyMatrices(camera.projectionMatrix,this.lightView));
    }

    actor(root,radius,shadow,kind){
        if(!root?.visible || !root.parent)return;
        const sphere=this.actorSphere;
        root.updateWorldMatrix(true,false);
        sphere.center.setFromMatrixPosition(root.matrixWorld);
        sphere.radius=radius*root.matrixWorld.getMaxScaleOnAxis();
        if(!(sphere.radius>0) || !Number.isFinite(sphere.center.lengthSq()+sphere.radius))return;
        const s=this.stats;
        s.actorsTested++;
        const outside=!this.frustum.intersectsSphere(sphere);
        if(!outside){
            if(!s.faces)return;
            this.actorBox.setFromCenterAndSize(sphere.center,this.actorSize.setScalar(2*sphere.radius));
            let i=0;
            while(i<s.faces && !DriverSectorVisibility.covered(this.actorBox,this.faces[i],this.eye))i++;
            if(i===s.faces)return;
        }
        if(shadow?.intersectsSphere(sphere)){
            s.shadowKept++;
            return;
        }
        this.hidden.push(root);
        root.visible=false;
        s[kind]++;
        if(outside)s.actorsOutside++;
        else s.actorsOccluded++;
    }

    actors(game){
        const shadow=this.shadowVolume(game);
        if(shadow===undefined)return;
        for(const v of game.vehicles||[]){
            if(!v || v===game.playerCar || v===game.targetCar || v.isTarget || v.targetMarker ||
               v===game.policeDoorTransition?.vehicle || v===game.vehicleMountTransition?.vehicle ||
               v._userCustomModel)continue;
            // Native/normalized fleet fits within 8 m including bus doors.
            // The front light cone reaches nearly 12 m from the origin.
            this.actor(v.root,v.headlightBeams?.visible?15:8,shadow,'vehiclesHidden');
        }
        for(const ped of game.pedManager?.pedestrians||[])
            this.actor(ped?.mesh,3.5,shadow,'pedestriansHidden');
    }

    render(game){
        try{
            if(this.apply(game.city,game.camera) && this.actorsEnabled)this.actors(game);
            game.renderer.render(game.scene,game.camera);
        }finally{
            for(const mesh of this.hidden)mesh.visible=true;
            this.hidden.length=0;
        }
    }
}
