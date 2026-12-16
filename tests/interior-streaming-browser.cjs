'use strict';
const {chromium}=require('playwright');
const path=require('node:path'), assert=require('node:assert/strict');

(async()=>{
    const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined,
        args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
    try{
        const page=await browser.newPage({viewport:{width:800,height:450}});
        page.setDefaultTimeout(120000);
        const errors=[];
        page.on('pageerror',e=>errors.push(e.message));
        const three=process.env.THREE_LOCAL||process.env.DRIVER_THREE_DIR;
        if(three)for(const file of ['build/three.min.js','examples/js/loaders/GLTFLoader.js']){
            await page.route('**/'+path.basename(file),r=>r.fulfill({
                path:path.join(three,file),contentType:'text/javascript'}));
        }
        await page.route(/fonts\.googleapis|fonts\.gstatic|cdn\.tailwindcss/,r=>r.abort());
        await page.addInitScript(()=>{
            localStorage.setItem('driver2-menu-preferences-v1',JSON.stringify({models:false,scanlines:false}));
            localStorage.setItem('driver2-graphics-v1',JSON.stringify({preset:'baixo'}));
        });
        await page.goto(process.env.DRIVER_QA_URL||'http://127.0.0.1:4173/');
        await page.waitForFunction(()=>window.DriverBoot&&window.THREE);
        await page.evaluate(()=>{
            window.layoutCalls=0;
            const original=DriverPlaceInteriorsR94.layout;
            DriverPlaceInteriorsR94.layout=function(...args){window.layoutCalls++;return original.apply(this,args);};
            window.DriverBoot.start('ride');
        });
        for(const city of ['chicago','havana','vegas','rio']){
            if(city!=='chicago')await page.evaluate(id=>DriverGame.requestCityChange(id),city);
            await page.waitForFunction(id=>window.DriverBoot.sessionReady&&window.DriverGame?.city.ready&&
                DriverGame.currentCityKey===id&&DriverGame.openWorld?.cityKey===id,city);
            const result=await page.evaluate(id=>{
                const g=DriverGame,c=g.city,F=DriverInteriorFinishes;
                const check=(pass,label)=>{if(!pass)throw new Error(id+' / '+label);};
                const cold=()=>!c.interiorShell&&!g.loadedInterior&&!c.tannerHomeFurnitureBoxes.length&&
                    c.interiors.every(p=>!p.activePlan&&!p.r82Loaded&&!p.r83Loaded&&!p.r84Loaded&&!p.r94Loaded);
                check(!window.layoutCalls,'layout criado ao registrar uma porta');
                if(id==='chicago')check(!F.recent.size,'textura de interior criada na rua');
                for(const p of c.interiors)c.interiorAt(p.door.x,p.door.z);
                g.homeSave.capture(g);
                check(cold(),'uma consulta externa carregou uma sala');
                g.mode='on_foot';
                const boxes=c.buildingBoxes.length;
                const hospital=c.interiors.find(p=>p.kind==='hospital');
                let floor,sign;
                for(let i=0;i<3;i++){
                    check(g.enterInterior(hospital),'entrada no hospital');
                    const group=hospital.r94Group;
                    const map=name=>group.getObjectByName(name).material.map;
                    floor ||= map('interior-floor-finish');
                    sign ||= map('interior-wayfinding');
                    check(floor===map('interior-floor-finish')&&sign===map('interior-wayfinding'),'reuso');
                    const {x,z}=hospital.inside;
                    g.camera.position.set(x,3,z-9);
                    g.camera.lookAt(x,2,z);
                    g.renderer.render(g.scene,g.camera);
                    const memory=g.renderer.info.memory, count=memory.textures;
                    check(g.leaveInterior()&&cold(),'saída do hospital');
                    check(memory.textures<=count-2,'texturas ainda na GPU');
                    check(c.buildingBoxes.length===boxes,'colisão do hospital acumulada');
                }
                let restaurant=null,shared=0;
                for(const room of c.interiors){
                    check(g.enterInterior(room),'entrada '+room.id);
                    const group=room.r94?room.r94Group:c.interiorShell?.group;
                    check(group?.children.length>0,'sala vazia '+room.id);
                    if(room.id==='home'){
                        check(c.tannerHomeFurnitureBoxes.length>4,'mobília sem colisão');
                        check(group.getObjectByName('tanner-home-floor'),'piso da casa ausente');
                    }
                    if(room.kind==='restaurante'){
                        const floor=group.getObjectByName('interior-floor-finish').material.map;
                        const sign=group.getObjectByName('interior-wayfinding').material.map;
                        if(restaurant){
                            // Os endereços podem estar separados por outras visitas. Visitar em sequência.
                            g.leaveInterior();
                            g.enterInterior(restaurant);
                            const first=restaurant.r94Group;
                            const a=first.getObjectByName('interior-floor-finish').material.map;
                            const b=first.getObjectByName('interior-wayfinding').material.map;
                            check(floor===a&&sign!==b,'piso compartilhado ou placa do restaurante incorreta');
                            shared++;
                        }
                        restaurant=room;
                    }
                    check(g.leaveInterior()&&cold(),'descarregamento '+room.id);
                    check(c.buildingBoxes.length===boxes&&F.recent.size<=4,'limite excedido');
                }
                if(id==='chicago'){
                    check(shared>0,'segundo restaurante não visitado');
                    const loft=c.interiors.find(p=>p.id==='r84-greektown-loft');
                    g.enterInterior(loft);
                    loft.r84Blueprint.doors[1].open=true;
                    g.leaveInterior();
                    const state=g.homeSave.capture(g);
                    check(state.interiorDoors[loft.id][1]&&cold(),'persistência da porta');
                    g.enterInterior(loft);
                    check(loft.r84Blueprint.doors[1].open,'porta fechou na volta');
                    g.startMission('story_caine');
                    check(c.interiorShell?.place.id==='warehouse'&&!loft.r84Loaded,'galpão de missão');
                    g.leaveInterior();
                    const outdoor=g.homeSave.capture(g);
                    check(g.homeSave.restore(g,outdoor)&&cold(),'restauração fora do galpão');
                    g.startMission('freeroam');
                    check(cold(),'reinício na rua');
                }
                const property=g.openWorld.places.find(p=>p.def?.save);
                if(property){
                    g.mode='on_foot';
                    g.enterInterior(property.interior);
                    const state=g.homeSave.capture(g);
                    g.leaveInterior();
                    check(g.homeSave.restore(g,state),'restauração do imóvel');
                    check(g.interiorPlace?.r94Loaded&&g.tanner.group.position.x===state.tanner.x,'posição restaurada');
                    g.leaveInterior();
                }
                window.layoutCalls=0;
                g.mode='driving';
                return {city:id,rooms:c.interiors.length,shared,cache:F.recent.size};
            },city);
            console.log(JSON.stringify(result));
        }
        assert.deepEqual(errors,[]);
    }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
