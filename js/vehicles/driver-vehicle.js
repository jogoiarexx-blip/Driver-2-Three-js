        /**
         * ============================================================================
         * MÓDULO 5: ENTIDADE DE VEÍCULO & FÍSICA MUSCLE-CAR ANOS 90
         * Inclui Botão Burnout (J-Turn), Capô/Porta-Malas Deformáveis e Sirene
         * ============================================================================
         */
        class DriverVehicle {
            static lightGeometries = new Map();

            static pairedLights(key, size, centers, material) {
                let geometry = this.lightGeometries.get(key);
                if (!geometry) {
                    const bulb = new THREE.BoxGeometry(...size);
                    const positions = bulb.attributes.position;
                    const vertices = new Float32Array(positions.count * 3 * centers.length);
                    const indices = new Uint16Array(bulb.index.count * centers.length);
                    centers.forEach(([x, y, z], i) => {
                        for (let v = 0; v < positions.count; v++) {
                            const offset = (i * positions.count + v) * 3;
                            vertices[offset] = positions.getX(v) + x;
                            vertices[offset + 1] = positions.getY(v) + y;
                            vertices[offset + 2] = positions.getZ(v) + z;
                        }
                        for (let j = 0; j < bulb.index.count; j++)
                            indices[i * bulb.index.count + j] = bulb.index.getX(j) + i * positions.count;
                    });
                    geometry = new THREE.BufferGeometry();
                    geometry.setAttribute('position', new THREE.BufferAttribute(vertices, 3));
                    geometry.setIndex(new THREE.BufferAttribute(indices, 1));
                    this.lightGeometries.set(key, geometry);
                }
                const mesh = new THREE.Mesh(geometry, material);
                mesh.userData.driverSharedGeometry = true;
                return mesh;
            }

            constructor(scene, config) {
                this.scene = scene;
                this.name = config.name || '1970 Muscle V8';
                this.color = config.color || 0xd97706;
                this.bodyStyle = config.bodyStyle || 'muscle';
                this.uploadedModel = config.uploadedModel || null;
                this.isPolice = !!config.isPolice;
                this.isTarget = !!config.isTarget;
                this.isSecret = !!config.isSecret;
                this.maxSpeed = config.maxSpeed || 52;
                this.accel = config.accel || 28;

                this.root = new THREE.Group();
                this.chassisTilt = new THREE.Group();
                this.root.add(this.chassisTilt);
                if(typeof DriverFakeShadows!=='undefined') {
                    const bike=this.bodyStyle==='motorcycle';
                    const long=this.bodyStyle==='bus' || this.bodyStyle==='truck';
                    this.contactShadow=DriverFakeShadows.create(bike?1.5:3.4,bike?3.5:long?8.4:6.3);
                    this.root.add(this.contactShadow);
                }

                this.x = config.x || 0;
                this.y = 0;
                this.z = config.z || 0;
                this.vy = 0;
                this.heading = config.heading || 0;
                this.speed = 0;
                this.lateralVelocity = 0;
                this.isSubmerged=false;
                this.waterRecoveryClock=0;
                this.lastDryPosition=null;
                this.steerAngle = 0;
                this.pitchAngle = 0;
                this.rollAngle = 0;

                // Estado de Dano, Deformação e Calotas (Driver 2)
                this.damage = config.initialDamage || 0;
                this.damageZones = { front: 0, rear: 0, left: 0, right: 0 };
                this.breakawayFlags={front:false,rear:false,left:false,right:false};
                this.lastImpactZone = null;
                this.hubcaps = 4;
                this.hubcapMeshes=[];
                this.nextHubcapIndex=0;
                this.engineSmokeClock=0;
                this.isDrifting = false;
                this.isBurnout = false;
                this.sirenActive = false;
                this.sirenTimer = 0;

                this.hoodPivot = null;
                this.trunkPivot = null;
                this.wheels = [];
                this.wheelRig=null;
                this.wheelRigConfig=config.wheelRig||null;
                this.wheelSpin = 0;
                this.motionClock = 0;
                this._suspensionBaseY = 0;
                this.headlightsOn = false;
                this.brakeLightsOn = false;
                this._cc0ModelApplied = false;
                this._userCustomModel = false;
                this.buildCarMesh();
                this.updateTransform();
                this.scene.add(this.root);
            }

            buildCarMesh() {
                // CP14: devolver a malha completa antes de reconstruir.
                if(this._lodLevel&&typeof DriverGraphicsQuality!=='undefined')
                    DriverGraphicsQuality.setVehicleLevel(this,0);
                // Preserva o Tanner real se a moto mudar de malha.
                const realRider=this.chassisTilt.children.find(
                    child=>child.userData?.driverPlayerRider)||null;
                if(realRider)this.chassisTilt.remove(realRider);
                // Ao voltar ao visual PS1, não deixar uma dobradiça GLB
                // antiga ligada aos controles de entrada/saída.
                if(this.policeDoorRig &&
                    typeof DriverPoliceDoorRig!=='undefined')
                    DriverPoliceDoorRig.cancel(this);
                this.policeDoorRig=null;
                this.entryDoorsR58=null;
                this.motorcycleSteerGroup=null;
                this._cc0ModelApplied = false;
                this._userCustomModel = false;
                this._uploadedCustomModel = null;
                this.motorcycleRider = null;
                this.hoodPivot = null;
                this.trunkPivot = null;
                this.sirenRed = null;
                this.sirenBlue = null;
                this.targetMarker = null;
                this.headlightBeams = null;
                this.lightsGroup = null;
                this.sirenAssembly = null;
                this.headlightMaterial = null;
                this.tailMaterial = null;
                this.reverseLightMaterial=null;
                this.turnSignalMaterials=null;
                this.damageGroup = null;
                this.damageParts = null;
                this.frontBumperMesh=null;
                this.rearBumperMesh=null;
                while (this.chassisTilt.children.length > 0) {
                    const old = this.chassisTilt.children[0];
                    GPUResourceUtils.disposeSubtree(old);
                    this.chassisTilt.remove(old);
                }
                this.wheels.forEach(w => {
                    GPUResourceUtils.disposeSubtree(w);
                    this.root.remove(w);
                });
                this.wheels = [];
                this.hubcapMeshes=[];
                this.wheelRig=null;

                if(this.bodyStyle==='motorcycle'){
                    this.buildMotorcycleMesh();
                    if(realRider)this.chassisTilt.add(realRider);
                    this.hideProceduralBody();
                    return;
                }

                const bodyMat = new THREE.MeshLambertMaterial({ color: this.color });
                this.bodyPaintMaterial = bodyMat;
                const secondaryMat = new THREE.MeshLambertMaterial({ color: this.isPolice ? 0xf8fafc : (this.isSecret ? 0xfacc15 : 0x18181b) });
                const glassMat = new THREE.MeshLambertMaterial({ color: 0x0f172a });
                const chromeMat = new THREE.MeshLambertMaterial({ color: 0xe2e8f0 });

                const zScale = (this.bodyStyle === 'bus') ? 1.55 : (this.bodyStyle === 'limo' ? 1.45 : (this.bodyStyle === 'truck' ? 1.32 : 1.0));
                this.chassisTilt.scale.set(1, 1, zScale);

                // Corpo central do chassi
                const lowerBody = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.72, 3.3), bodyMat);
                lowerBody.position.y = 0.72;
                lowerBody.castShadow = true;
                this.chassisTilt.add(lowerBody);

                // Geometria extra para Ônibus e Caminhão Baú (Exclusivos do Driver 2!)
                if (this.bodyStyle === 'bus') {
                    const busTop = new THREE.Mesh(new THREE.BoxGeometry(2.32, 1.15, 4.9), bodyMat);
                    busTop.position.set(0, 1.55, 0);
                    const busWindows = new THREE.Mesh(new THREE.BoxGeometry(2.36, 0.55, 4.6), glassMat);
                    busWindows.position.set(0, 1.68, 0);
                    this.chassisTilt.add(busTop, busWindows);
                } else if (this.bodyStyle === 'truck') {
                    const cargoBox = new THREE.Mesh(
                        new THREE.BoxGeometry(2.48, 1.85, 3.2),
                        new THREE.MeshLambertMaterial({
                            color:this.isSecret?this.color:0xf1f5f9
                        })
                    );
                    cargoBox.position.set(0, 1.75, -0.85);
                    this.chassisTilt.add(cargoBox);
                }

                // CAPÔ DIANTEIRO ARTICULADO (Abre/Amassa quando o carro bate!)
                this.hoodPivot = new THREE.Group();
                this.hoodPivot.position.set(0, 0.72, 0.95);
                const hoodMesh = new THREE.Mesh(new THREE.BoxGeometry(2.33, 0.70, 1.6), bodyMat);
                hoodMesh.position.set(0, 0, 0.8);
                this.hoodPivot.add(hoodMesh);

                // Blower Supercharger cromado no capô para o Carro Secreto!
                if (this.isSecret) {
                    const blower = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.45, 0.85), chromeMat);
                    blower.position.set(0, 0.45, 0.75);
                    this.hoodPivot.add(blower);
                }
                this.chassisTilt.add(this.hoodPivot);

                // PORTA-MALAS TRASEIRO ARTICULADO (Abre/Amassa quando damage > 60%)
                this.trunkPivot = new THREE.Group();
                this.trunkPivot.position.set(0, 0.72, -0.95);
                const trunkMesh = new THREE.Mesh(new THREE.BoxGeometry(2.33, 0.70, 1.6), bodyMat);
                trunkMesh.position.set(0, 0, -0.8);
                this.trunkPivot.add(trunkMesh);
                this.chassisTilt.add(this.trunkPivot);

                // Faixa esportiva ou pintura branca nas portas da polícia
                if (this.isPolice) {
                    const doorPaint = new THREE.Mesh(new THREE.BoxGeometry(2.38, 0.65, 2.1), secondaryMat);
                    doorPaint.position.set(0, 0.72, 0);
                    this.chassisTilt.add(doorPaint);
                } else {
                    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.74, 3.32), secondaryMat);
                    stripe.position.y = 0.72;
                    this.chassisTilt.add(stripe);
                }

                // Cabine / Teto
                const cabin = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.62, 2.35), this.isPolice ? secondaryMat : bodyMat);
                cabin.position.set(0, 1.35, -0.2);
                this.chassisTilt.add(cabin);

                // Para-brisas
                const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.52, 2.42), glassMat);
                windshield.position.set(0, 1.33, -0.2);
                this.chassisTilt.add(windshield);

                // Para-choques cromados dianteiro e traseiro
                const frontBumper = new THREE.Mesh(new THREE.BoxGeometry(2.45, 0.25, 0.25), chromeMat);
                frontBumper.position.set(0, 0.48, 2.58);
                const rearBumper = new THREE.Mesh(new THREE.BoxGeometry(2.45, 0.25, 0.25), chromeMat);
                rearBumper.position.set(0, 0.48, -2.58);
                this.chassisTilt.add(frontBumper, rearBumper);
                this.frontBumperMesh=frontBumper;
                this.rearBumperMesh=rearBumper;

                // Faróis dianteiros e lanternas traseiras
                const headlightMat = new THREE.MeshBasicMaterial({ color: 0x605735 });
                const taillightMat = new THREE.MeshBasicMaterial({ color: 0x6b171d });
                this.headlightMaterial = headlightMat;
                this.tailMaterial = taillightMat;
                this.lightsGroup = new THREE.Group();

                // Feixes luminosos de farol no chão (Cone translúcido estilo PS1 Noturno)
                const beamGeo = new THREE.ConeGeometry(1.9, 9.5, 8, 1, true);
                beamGeo.rotateX(Math.PI / 2);
                const beamMat = new THREE.MeshBasicMaterial({
                    color: 0xfef08a,
                    transparent: true,
                    opacity: 0.16,
                    side: THREE.DoubleSide,
                    depthWrite: false
                });
                this.headlightBeams = new THREE.Mesh(beamGeo, beamMat);
                this.headlightBeams.position.set(0, 0.45, 7.2);
                this.headlightBeams.visible = this.headlightsOn;
                this.lightsGroup.add(this.headlightBeams);

                // Lanternas auxiliares independentes: ré e piscas.
                // Funcionam também com um GLB customizado, pois lightsGroup
                // é preservado ao substituir a carroceria.
                const reverseMat=new THREE.MeshBasicMaterial({color:0x332d20});
                this.reverseLightMaterial=reverseMat;
                const leftBlink=new THREE.MeshBasicMaterial({color:0x59320d});
                const rightBlink=new THREE.MeshBasicMaterial({color:0x59320d});
                this.turnSignalMaterials={left:leftBlink,right:rightBlink};
                this.lightsGroup.add(
                    DriverVehicle.pairedLights('left', [.20,.16,.12], [[-.99,.77,-2.60],[-.99,.77,2.60]], leftBlink),
                    DriverVehicle.pairedLights('right', [.20,.16,.12], [[.99,.77,-2.60],[.99,.77,2.60]], rightBlink),
                    DriverVehicle.pairedLights('front', [.4,.2,.1], [[-.75,.78,2.55],[.75,.78,2.55]], headlightMat),
                    DriverVehicle.pairedLights('rear', [.45,.2,.1], [[-.75,.78,-2.55],[.75,.78,-2.55]], taillightMat),
                    DriverVehicle.pairedLights('reverse', [.22,.14,.11], [[-.33,.78,-2.60],[.33,.78,-2.60]], reverseMat)
                );
                this.chassisTilt.add(this.lightsGroup);

                // Giroflex Policial
                if (this.isPolice) {
                    const barBase = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.12, 0.3), chromeMat);
                    barBase.position.set(0, 1.72, -0.1);
                    this.sirenRed = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.18, 0.28), new THREE.MeshBasicMaterial({ color: 0xdc2626 }));
                    this.sirenRed.position.set(-0.38, 1.78, -0.1);
                    this.sirenBlue = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.18, 0.28), new THREE.MeshBasicMaterial({ color: 0x2563eb }));
                    this.sirenBlue.position.set(0.38, 1.78, -0.1);
                    this.sirenAssembly = new THREE.Group();
                    this.sirenAssembly.add(barBase, this.sirenRed, this.sirenBlue);
                    this.chassisTilt.add(this.sirenAssembly);
                }

                // Seta indicadora acima do carro-alvo em missões
                if (this.isTarget) {
                    const coneGeo = new THREE.ConeGeometry(0.6, 1.2, 4);
                    coneGeo.rotateX(Math.PI);
                    this.targetMarker = new THREE.Mesh(coneGeo, new THREE.MeshBasicMaterial({ color: 0xef4444 }));
                    this.targetMarker.position.set(0, 3.3, 0);
                    this.chassisTilt.add(this.targetMarker);
                }

                // 4 Rodas
                const wheelGeo = new THREE.CylinderGeometry(0.44, 0.44, 0.36, 12);
                wheelGeo.rotateZ(Math.PI / 2);
                const tireMat = new THREE.MeshLambertMaterial({ color: 0x111827 });
                const capMat=new THREE.MeshLambertMaterial({color:0xc9cacc});
                const capGeo=new THREE.CylinderGeometry(.27,.27,.05,12);
                capGeo.rotateZ(Math.PI/2);

                const wheelPositions = [
                    { x: -1.18, y: 0.44, z: 1.55 },
                    { x: 1.18, y: 0.44, z: 1.55 },
                    { x: -1.18, y: 0.44, z: -1.55 },
                    { x: 1.18, y: 0.44, z: -1.55 }
                ];

                wheelPositions.forEach((pos,index) => {
                    const wMesh = new THREE.Mesh(wheelGeo, tireMat);
                    wMesh.position.set(pos.x, pos.y, pos.z);
                    const cap=new THREE.Mesh(capGeo,capMat);
                    cap.position.x=pos.x<0?-.205:.205;
                    cap.name='detachable-hubcap-'+index;
                    wMesh.add(cap);
                    this.hubcapMeshes.push(cap);
                    this.root.add(wMesh);
                    this.wheels.push(wMesh);
                });
                // R58: visible hinged doors for the native car body.
                // Imported GLBs keep their own hinges; do not cut custom skin.
                if(typeof DriverVehicleDoorsR58!=='undefined')
                    DriverVehicleDoorsR58.attach(this,bodyMat,glassMat);
                VehicleDamageFX.attach(this);
                VehicleVisuals.setHeadlights(this, this.headlightsOn);
                if(realRider)this.chassisTilt.add(realRider);
                this.hideProceduralBody();
            }

            // Carros procedurais não aparecem enquanto os GLBs locais carregam.
            // Preservamos a física/colisão independente da carroceria visível.
            hideProceduralBody(){
                this.chassisTilt.visible=false;
                for(const wheel of this.wheels)wheel.visible=false;
            }

            // Só usado em falha TOTAL dos modelos do repositório: o veículo
            // nunca fica invisível e continua dirigível até novo download.
            showProceduralFallback(){
                if(this._cc0ModelApplied)return;
                this.chassisTilt.visible=true;
                for(const wheel of this.wheels)wheel.visible=true;
            }

            buildMotorcycleMesh(){
                this.chassisTilt.scale.set(1,1,1);this.hubcaps=0;
                const mat=new THREE.MeshLambertMaterial({color:this.color});this.bodyPaintMaterial=mat;
                const body=new THREE.Mesh(new THREE.BoxGeometry(.55,.48,1.7),mat);
                body.position.y=.82;this.chassisTilt.add(body);
                const tire=new THREE.MeshLambertMaterial({color:0x171717});
                const geo=new THREE.CylinderGeometry(.4,.4,.20,12);geo.rotateZ(Math.PI/2);
                for(const z of [1,-1]){
                    const wheel=new THREE.Mesh(geo,tire);wheel.position.set(0,.4,z);
                    this.root.add(wheel);this.wheels.push(wheel);
                }
                // R58: recognizable compact motorcycle instead of a
                // single rectangular chassis. Shared low-poly primitives;
                // none of these parts alter the collision footprint.
                const steel=new THREE.MeshLambertMaterial({color:0x9ca3af});
                const dark=new THREE.MeshLambertMaterial({color:0x20252c});
                const saddle=new THREE.MeshLambertMaterial({color:0x15171b});
                const light=new THREE.MeshBasicMaterial({color:0xf0e1b1});
                const engine=new THREE.Mesh(new THREE.BoxGeometry(.46,.37,.45),steel);
                engine.position.set(0,.69,-.08);this.chassisTilt.add(engine);
                const seat=new THREE.Mesh(new THREE.BoxGeometry(.53,.115,.93),saddle);
                seat.position.set(0,1.18,-.42);this.chassisTilt.add(seat);
                const tank=new THREE.Mesh(new THREE.SphereGeometry(.43,10,7),mat);
                tank.scale.set(.79,.53,1.12);
                tank.position.set(0,1.16,.31);this.chassisTilt.add(tank);
                const tail=new THREE.Mesh(new THREE.BoxGeometry(.50,.16,.58),mat);
                tail.position.set(0,1.18,-.99);this.chassisTilt.add(tail);
                const exhaust=new THREE.Mesh(new THREE.CylinderGeometry(.068,.08,1.20,7),steel);
                exhaust.rotation.x=Math.PI/2;
                exhaust.position.set(.37,.62,-.42);this.chassisTilt.add(exhaust);
                for(const side of [-1,1]){
                    const peg=new THREE.Mesh(new THREE.CylinderGeometry(.052,.052,.30,6),dark);
                    peg.rotation.z=Math.PI/2;
                    peg.position.set(side*.31,.67,-.17);
                    this.chassisTilt.add(peg);
                }
                const steering=new THREE.Group();
                steering.name='motorcycle-steering-r58';
                steering.position.set(0,0,1.00);
                for(const side of [-1,1]){
                    const fork=new THREE.Mesh(new THREE.CylinderGeometry(.055,.069,1.02,7),steel);
                    fork.position.set(side*.22,.82,0);
                    steering.add(fork);
                    const grip=new THREE.Mesh(new THREE.CylinderGeometry(.052,.052,.27,7),dark);
                    grip.rotation.z=Math.PI/2;
                    grip.position.set(side*.34,1.47,-.26);
                    steering.add(grip);
                }
                const bar=new THREE.Mesh(new THREE.CylinderGeometry(.046,.046,.80,7),steel);
                bar.rotation.z=Math.PI/2;bar.position.set(0,1.47,-.26);
                steering.add(bar);
                const lamp=new THREE.Mesh(new THREE.CylinderGeometry(.19,.17,.22,12),light);
                lamp.rotation.x=Math.PI/2;
                lamp.position.set(0,1.16,.25);
                steering.add(lamp);
                this.motorcycleSteerGroup=steering;
                this.chassisTilt.add(steering);
                this.mountMotorcycleRider();
            }

            mountMotorcycleRider(){
                if(this.motorcycleRider?.parent)
                    this.motorcycleRider.parent.remove(this.motorcycleRider);
                const group=new THREE.Group();
                group.name='motorcycle-seated-rider';
                const jacket=new THREE.MeshLambertMaterial({color:0x451a03});
                const jeans=new THREE.MeshLambertMaterial({color:0x1d4ed8});
                const skin=new THREE.MeshLambertMaterial({color:0xfdba74});
                const hair=new THREE.MeshLambertMaterial({color:0x27272a});
                const boots=new THREE.MeshLambertMaterial({color:0x1c1917});
                const part=(w,h,d,x,y,z,mat,rx=0)=>{
                    const mesh=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);
                    mesh.position.set(x,y,z);
                    mesh.rotation.x=rx;group.add(mesh);
                    return mesh;
                };
                // Silhueta sentada: quadril sobre banco, tronco levemente
                // inclinado, pés nos apoios e mãos alcançando o guidão.
                part(.45,.18,.31,0,1.29,-.38,jeans);
                part(.52,.63,.30,0,1.66,-.29,jacket,-.17);
                part(.34,.36,.34,0,2.10,-.19,skin);
                part(.36,.13,.36,0,2.31,-.21,hair);
                for(const side of [-1,1]){
                    part(.19,.39,.18,side*.31,1.66,-.08,jacket,-.55);
                    part(.16,.40,.16,side*.32,1.38,.18,jacket,-.70);
                    part(.14,.14,.15,side*.33,1.24,.43,skin);
                    part(.23,.45,.24,side*.18,1.11,-.14,jeans,-.58);
                    part(.19,.43,.20,side*.26,.82,.07,jeans,.34);
                    part(.24,.14,.36,side*.27,.62,.23,boots);
                }
                group.visible=false;
                this.motorcycleRider=group;
                this.chassisTilt.add(group);
            }

            applyCC0Model(modelScene, shared = true) {
                // CP14: devolver a malha completa antes de reconstruir.
                if(this._lodLevel&&typeof DriverGraphicsQuality!=='undefined')
                    DriverGraphicsQuality.setVehicleLevel(this,0);
                // Usuário pode substituir outro GLB manualmente. Apenas downloads
                // automáticos não podem sobrescrever uma importação pessoal.
                if (!modelScene || (this._userCustomModel && shared)) return false;
                const box = new THREE.Box3().setFromObject(modelScene);
                const size = box.getSize(new THREE.Vector3());
                if (!Number.isFinite(size.x + size.y + size.z) ||
                    Math.min(size.x, size.y, size.z) < 0.01) return false;

                // Ajuste ao chassi físico, sem criar um segundo carro sobre o original.
                const bike=this.bodyStyle==='motorcycle';
                const bus=this.bodyStyle==='bus';
                const limo=this.bodyStyle==='limo';
                const width = bike?1.05:bus?2.72:2.45;
                const length = bike?2.8:bus?8.00:limo?7.35:
                    this.bodyStyle === 'truck' ? 6.6 : 5.15;
                const height = bike?1.5:bus?3.45:
                    this.bodyStyle === 'truck' ? 3.3 : 2.05;
                // O GLB do ônibus enviado é mais curto nas proporções
                // originais: encaixar largura, altura e comprimento no collider
                // existente evita atravessar paredes ou rodas afundadas.
                const scale = Math.min(width / size.x, length / size.z, height / size.y);
                const sx=bus?width/size.x:limo?Math.min(width/size.x,scale*1.08):scale;
                const sy=bus?height/size.y:scale;
                const sz=(bus||limo)?length/size.z:scale;
                const preserved = [this.sirenAssembly, this.targetMarker,
                    this.lightsGroup, this.damageGroup,
                    ...this.chassisTilt.children.filter(
                        child=>child.userData?.driverPlayerRider)];
                this.chassisTilt.children.slice().forEach(child => {
                    if (!preserved.includes(child)) {
                        GPUResourceUtils.disposeSubtree(child);
                        this.chassisTilt.remove(child);
                    }
                });
                this.wheels.forEach(w => {
                    GPUResourceUtils.disposeSubtree(w);
                    this.root.remove(w);
                });
                this.wheels = [];
                this.hubcapMeshes=[];
                this.wheelRig=null;
                this.entryDoorsR58=null;
                this.motorcycleSteerGroup=null;
                this.frontBumperMesh=null;
                this.rearBumperMesh=null;
                this.chassisTilt.scale.set(1, 1, 1);
                if(bus)modelScene.scale.set(sx,sy,sz);
                else if(limo)modelScene.scale.set(sx,sy,sz);
                else modelScene.scale.setScalar(scale);
                modelScene.position.set(
                    -(box.min.x + box.max.x) * 0.5 * sx,
                    (bike||this.uploadedModel||this._repositoryModelPending?0.03:0.34) - box.min.y * sy,
                    -(box.min.z + box.max.z) * 0.5 * sz
                );
                modelScene.traverse(obj => {
                    if (obj.isMesh) {
                        obj.frustumCulled = true;
                        obj.castShadow = false;
                        obj.userData.cc0SharedAsset = shared;
                    }
                });
                this.chassisTilt.add(modelScene);
                this.chassisTilt.visible=true;
                this.hoodPivot = null;
                this.trunkPivot = null;
                this._cc0ModelApplied = shared;
                // R92: portas articuladas também nos modelos GLB.
                if(!bike&&typeof DriverVehicleDoorsR58!=='undefined'&&
                    DriverVehicleDoorsR58.attachSized){
                    try{
                        DriverVehicleDoorsR58.attachSized(this,
                            DriverVehicleDoorsR58.estimatePaint(modelScene,this.color),{
                            halfW:size.x*(bus?sx:scale)/2,
                            halfL:size.z*(bus||limo?sz:scale)/2,
                            height:size.y*(bus?sy:scale),
                            y0:modelScene.position.y+box.min.y*(bus?sy:scale)});
                    }catch(_){}
                }
                if(bike)this.mountMotorcycleRider();
                VehicleVisuals.setHeadlights(this, this.headlightsOn);
                return true;
            }

            updatePhysics(dt, input, cityBuilder, effects, audio, isPlayer = false) {
                if(this.isSubmerged){
                    if(this.contactShadow)this.contactShadow.visible=false;
                    this.waterRecoveryClock=Math.max(0,this.waterRecoveryClock-dt);
                    this.speed=0;this.lateralVelocity=0;
                    this.y=Math.max(-2.7,this.y-1.4*dt);
                    if(this.waterRecoveryClock<=0){
                        const safe=this.lastDryPosition ||
                            {x:0,z:-80,heading:0};
                        this.x=safe.x;this.z=safe.z;
                        this.heading=safe.heading||0;
                        this.y=cityBuilder.getGroundHeightAt(this.x,this.z,this.y,true);
                        this.vy=0;this.isSubmerged=false;
                        this.prevX=this.x;this.prevZ=this.z;
                    }
                    this.updateTransform();
                    return;
                }
                // R92: controle analógico (opcional); teclado/toque seguem digitais.
                const analogT = isPlayer && Number.isFinite(input.throttleAxis) && input.throttleAxis !== 0;
                const forwardThrottle = analogT ? input.throttleAxis : (input.up ? 1 : (input.down ? -1 : 0));
                // Câmera Three.js atrás do carro: quando ele aponta para +Z,
                // +X fica à ESQUERDA da tela. Preservar a sensação original
                // de A/D; a IA usa o sentido matemático da via.
                const analogS = isPlayer && Number.isFinite(input.steerAxis) && input.steerAxis !== 0;
                const steerInput = analogS ? input.steerAxis : isPlayer ?
                    (input.left ? 1 : 0) - (input.right ? 1 : 0) :
                    (input.right ? 1 : 0) - (input.left ? 1 : 0);
                const handbrake = !!input.handbrake;
                const burnoutKey = !!input.sprint; // Botão dedicado de Burnout (SHIFT / C)

                const armorFactor = this.isSecret ? 0.35 : 1.0;
                // A física agora está separada do desenho do carro, permitindo
                // ajuste/testes por subsistema sem comprometer o WebGL.
                const centrifugal = DriverArcadePhysics.update(
                    this, dt, forwardThrottle, steerInput, handbrake, burnoutKey
                );

                // Deformação Visual de Lataria (Capô e Porta-Malas abrindo/amassando com o Dano)
                if (this.hoodPivot && this.trunkPivot) {
                    if (this.damage > 35) {
                        const flap = Math.min(0.55, ((this.damage - 35) / 65) * 0.45) + Math.abs(Math.sin(Date.now() * 0.015)) * (Math.abs(this.speed) * 0.002);
                        this.hoodPivot.rotation.x = -flap;
                    } else {
                        this.hoodPivot.rotation.x = 0;
                    }
                    if (this.damage > 60) {
                        this.trunkPivot.rotation.x = Math.min(0.48, ((this.damage - 60) / 40) * 0.4);
                    } else {
                        this.trunkPivot.rotation.x = 0;
                    }
                }

                // Curvas extremas também podem arrancar uma calota real,
                // deixando a roda sem seu disco cromado.
                if(this.isDrifting&&this.hubcaps>0 &&
                    Math.abs(centrifugal)>.68&&
                    Math.random()<Math.min(.4,dt*.9))
                    this.loseHubcap(effects,
                        Math.cos(this.heading)*9*steerInput,
                        -Math.sin(this.heading)*9*steerInput,
                        isPlayer?audio:null);

                // 5. Deslocamento no mundo + Rampa da Ponte Levadiça
                const vx = Math.sin(this.heading) * this.speed + Math.cos(this.heading) * this.lateralVelocity;
                const vz = Math.cos(this.heading) * this.speed - Math.sin(this.heading) * this.lateralVelocity;

                this.prevX=this.x;
                this.prevZ=this.z;
                const nextX = this.x + vx * dt;
                const nextZ = this.z + vz * dt;

                // A inclinação de 10°..30° lança o carro somente quando ele
                // cruza a ponta das folhas, em velocidade suficiente.
                // Cooldown por veículo evita múltiplos impulsos no mesmo salto.
                this.chicagoBridgeJumpCooldown=Math.max(0,
                    (this.chicagoBridgeJumpCooldown||0)-dt);
                if(this.chicagoBridgeJumpCooldown<=0 &&
                    typeof DriverChicagoEastBridge!=='undefined'){
                    const impulse=DriverChicagoEastBridge.jumpVelocity(
                        cityBuilder,this.x,this.z,nextX,nextZ,
                        this.speed,this.y);
                    if(impulse>0){
                        this.vy=Math.max(this.vy||0,impulse);
                        this.chicagoBridgeJumpCooldown=1.25;
                    }
                }

                // Referência de altura evita teleporte de carros sob a
                // plataforma da ferrovia para o piso 11m acima.
                const groundBefore=cityBuilder.getGroundHeightAt(
                    this.x,this.z,this.y,true);
                const groundHeight=cityBuilder.getGroundHeightAt(
                    nextX,nextZ,this.y,true);
                const travel=Math.hypot(nextX-this.x,nextZ-this.z);
                const steepStep=groundHeight>groundBefore+
                    (.18+travel*.57) && groundHeight>this.y+.55;
                // Um salto genuíno só ocorre ao perder uma superfície
                // elevada enquanto vinha subindo, com velocidade suficiente.
                const lip=groundBefore-groundHeight>.55 &&
                    (this.surfaceSlope||0)>.07&&Math.abs(this.speed)>22;
                if(lip&&Math.abs(this.y-groundBefore)<.8){
                    this.vy=Math.min(7,Math.abs(this.speed)*
                        this.surfaceSlope*.40);
                }
                if(groundHeight>=groundBefore){
                    this.surfaceSlope=travel>.01?
                        Math.min(.75,Math.max(0,
                            (groundHeight-groundBefore)/travel)):0;
                }
                // A transição da rampa é resolvida por contacto com a
                // superfície. Nunca converter um degrau em vy=altura*18.
                if(this.y>groundHeight+.08 || this.vy>0){
                    this.vy=Math.max(-24,this.vy-24*dt);
                    this.y+=this.vy*dt;
                    if(this.y<=groundHeight && !steepStep){
                        if(this.vy < -10 && audio && isPlayer)
                            audio.playCrash(.6);
                        this.y=groundHeight;
                        this.vy=0;
                    }
                } else if(!steepStep) {
                    this.y=groundHeight;
                    this.vy=0;
                }
                if(cityBuilder.isWaterAt?.(nextX,nextZ)&&this.y<-.55){
                    this.isSubmerged=true;
                    this.waterRecoveryClock=1.3;
                    this.damage=Math.min(100,this.damage+9);
                    if(typeof effects?.spawnWaterSplash==='function')
                        effects.spawnWaterSplash(this.x,this.y,this.z);
                    if(isPlayer && audio?.playCrash)audio.playCrash(.6);
                }
                if(!cityBuilder.isWaterAt?.(this.x,this.z)&&
                    (this.z<=26||this.z>=74) &&
                    Math.abs(this.y-groundBefore)<.9 &&
                    !cityBuilder.isPointBlocked?.(this.x,this.z,2.2,this.y)){
                    this.lastDryPosition={
                        x:this.x,z:this.z,heading:this.heading
                    };
                }

                // R54: no píer e nos estádios, amostra a trajetória entre
                // frames para não atravessar grades finas em alta velocidade.
                // Fora destes marcos usa o teste original (mesmo custo).
                const needsLandmarkSweep=
                    typeof DriverChicagoPierStadiumR53!=='undefined' &&
                    DriverChicagoPierStadiumR53.needsSweep(
                        cityBuilder,this.x,this.z,nextX,nextZ);
                const wallBlocked=(tx,tz)=>needsLandmarkSweep?
                    DriverChicagoPierStadiumR53.pathBlocked(
                        cityBuilder,this.x,this.z,tx,tz,1.55,this.y):
                    cityBuilder.isPointBlocked(tx,tz,1.55,this.y);

                if (!steepStep && !wallBlocked(nextX,nextZ)) {
                    this.x = nextX;
                    this.z = nextZ;
                } else {
                    // Deslizamento junto a paredes: permite avançar no eixo livre
                    // em vez de parar completamente numa quina.
                    const freeX = !steepStep && !wallBlocked(nextX,this.z);
                    const freeZ = !steepStep && !wallBlocked(this.x,nextZ);
                    if (freeX) this.x = nextX;
                    if (freeZ) this.z = nextZ;
                    const impactNow = performance.now();
                    const impactSpeed = Math.abs(this.speed) *
                        (freeX || freeZ ? 0.48 : 1);
                    if (impactSpeed > 8 && impactNow - (this.lastWallImpactAt || 0) > 450) {
                        this.lastWallImpactAt = impactNow;
                        // Pilares de aço do Lower Wacker causam dano superior
                        // às paredes comuns, com faíscas sob demanda.
                        const steelImpact=typeof DriverChicagoLowerWacker!=='undefined' &&
                            DriverChicagoLowerWacker.isPillarContact(
                                cityBuilder,nextX,nextZ,1.55);
                        this.damage = Math.min(100, this.damage +
                            impactSpeed * (steelImpact ? 0.56 : 0.30) * armorFactor);
                        if(steelImpact && effects?.spawnImpactSparks)
                            effects.spawnImpactSparks(
                                this.x,this.y+0.8,this.z,
                                Math.min(1,impactSpeed/38));
                        // Localiza o choque na lataria sem deslocar os colliders.
                        const collisionX = freeX ? 0 : vx;
                        const collisionZ = freeZ ? 0 : vz;
                        const contactLength = Math.hypot(collisionX,collisionZ);
                        if (contactLength>0.01) {
                            const zone=DriverVehicleCollisions.recordZone(this,
                                collisionX/contactLength,collisionZ/contactLength,
                                impactSpeed*armorFactor);
                            if(effects && typeof effects.spawnCarBreakaway==='function')
                                effects.spawnCarBreakaway(this,zone,impactSpeed);
                        }
                        if (audio && isPlayer) audio.playCrash(Math.min(1, impactSpeed / 35));
                        if(this.hubcaps>0&&impactSpeed>24)
                            this.loseHubcap(effects,-vx*.3,-vz*.3,
                                isPlayer?audio:null);
                    }
                    // Dissipa a energia contra a superfície, sem quicar para trás
                    // repetidamente a cada frame.
                    this.speed *= freeX || freeZ ? 0.84 : -0.20;
                    this.lateralVelocity *= 0.42;
                }

                // 6. Curvas fechadas em alta velocidade cantam pneu,
                // deixam marcas e soltam fumaça mesmo sem SHIFT/Espaço.
                const hardCorner = Math.abs(steerInput) > .45 &&
                    Math.abs(this.speed) > 22;
                const shouldSmoke = (this.isDrifting || hardCorner) &&
                    this.y < 0.3;
                if(shouldSmoke) {
                    this.skidFxClock=(this.skidFxClock||0)+dt;
                    const markNow=this.skidFxClock>=.075;
                    if(markNow)this.skidFxClock=0;
                    const rearLeftX = this.x - Math.sin(this.heading) * 1.5 - Math.cos(this.heading) * 1.05;
                    const rearLeftZ = this.z - Math.cos(this.heading) * 1.5 + Math.sin(this.heading) * 1.05;
                    const rearRightX = this.x - Math.sin(this.heading) * 1.5 + Math.cos(this.heading) * 1.05;
                    const rearRightZ = this.z - Math.cos(this.heading) * 1.5 - Math.sin(this.heading) * 1.05;

                    if(markNow){
                        effects.addSkidMark(rearLeftX,rearLeftZ,this.heading);
                        effects.addSkidMark(rearRightX,rearRightZ,this.heading);
                        // Até 18 partículas/segundo, independente de FPS.
                        if(Math.random()<(hardCorner?.72:.54)){
                            effects.spawnTireSmoke(rearLeftX,this.y,rearLeftZ,false);
                            effects.spawnTireSmoke(rearRightX,this.y,rearRightZ,false);
                        }
                    }
                }

                // Fumaça progressiva: vapor cinza a partir de 35%,
                // cinza escuro acima de 60%, preta em dano crítico.
                // Acumulador temporal para consistência entre 30/60FPS.
                const smokeRatio=Math.max(0,Math.min(1,
                    (this.damage-35)/65));
                if(smokeRatio>0){
                    this.engineSmokeClock+=Math.max(0,dt)*
                        (1+smokeRatio*5);
                    if(this.engineSmokeClock>=1){
                        this.engineSmokeClock%=1;
                        effects?.spawnTireSmoke?.(
                            this.x+Math.sin(this.heading)*1.9,
                            this.y+1.0,
                            this.z+Math.cos(this.heading)*1.9,
                            this.damage>=75,
                            this.damage<75?0x868686:null
                        );
                    }
                }else this.engineSmokeClock=0;

                // Giroflex da polícia piscando
                if (this.isPolice && this.sirenRed && this.sirenBlue) {
                    this.sirenTimer += dt * 10;
                    if (this.sirenActive) {
                        const flash = Math.sin(this.sirenTimer) > 0;
                        this.sirenRed.material.color.setHex(flash ? 0xff1111 : 0x450a0a);
                        this.sirenBlue.material.color.setHex(!flash ? 0x3b82f6 : 0x172554);
                    } else {
                        this.sirenRed.material.color.setHex(0x7f1d1d);
                        this.sirenBlue.material.color.setHex(0x1e3a8a);
                    }
                }

                if (this.targetMarker) {
                    this.targetMarker.rotation.y += dt * 3;
                    this.targetMarker.position.y = 3.2 + Math.sin(Date.now() * 0.008) * 0.35;
                }

                VehicleVisuals.update(this, dt, input);
                if(this.contactShadow) {
                    const gap=this.y-groundHeight;
                    this.contactShadow.visible=!this.isSubmerged && gap>=-0.1 && gap<1.5;
                    this.contactShadow.position.y=0.045-Math.max(0,gap);
                }
                this.updateTransform();
            }

            loseHubcap(effects,vx=0,vz=0,audio=null){
                if(this.hubcaps<=0)return false;
                const index=this.nextHubcapIndex%4;
                this.nextHubcapIndex++;
                this.hubcaps--;
                if(this.hubcapMeshes[index])
                    this.hubcapMeshes[index].visible=false;
                effects?.ejectHubcap?.(this.x,this.y,this.z,vx,vz,audio);
                return true;
            }

            setPaintColor(hex) {
                this.color=hex;
                if(this._userCustomModel){
                    DriverUserCarPaint.setColor(this.chassisTilt,hex);
                } else if(this.bodyPaintMaterial &&
                    this.bodyPaintMaterial.color &&
                    !this._cc0ModelApplied){
                    this.bodyPaintMaterial.color.setHex(hex);
                }
            }

            updateTransform() {
                this.root.position.set(this.x, this.y, this.z);
                this.root.rotation.y = this.heading;
                if(this.motorcycleSteerGroup)
                    this.motorcycleSteerGroup.rotation.y=this.steerAngle*.9;
                if (this.wheels.length >= 2) {
                    this.wheels.forEach(w => { w.rotation.x = this.wheelSpin; });
                    this.wheels[0].rotation.y = this.steerAngle;
                    this.wheels[1].rotation.y = this.bodyStyle==='motorcycle'?0:this.steerAngle;
                }
            }
        }

