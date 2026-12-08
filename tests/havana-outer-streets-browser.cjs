'use strict';

const assert=require('node:assert/strict');
const path=require('node:path');
const {chromium}=require('playwright');
const base=(process.env.DRIVER_QA_URL||'http://127.0.0.1:4173/').replace(/\/?$/,'/');

(async()=>{
    const browser=await chromium.launch({headless:true,
        executablePath:process.env.CHROME_PATH||undefined,
        args:['--use-gl=angle','--use-angle=swiftshader','--enable-webgl',
            '--ignore-gpu-blocklist','--enable-unsafe-swiftshader']});
    try{
        const page=await browser.newPage({viewport:{width:960,height:540}});
        page.setDefaultTimeout(300000);
        const errors=[];
        page.on('pageerror',error=>errors.push(String(error)));
        if(process.env.THREE_LOCAL){
            await page.route(/cdnjs\.cloudflare\.com\/ajax\/libs\/three\.js\/r128\/three\.min\.js|cdn\.jsdelivr\.net\/npm\/three@0\.128\.0\/examples\/js\/loaders\/GLTFLoader\.js/,
                route=>route.fulfill({path:path.join(process.env.THREE_LOCAL,
                    route.request().url().includes('GLTFLoader')?
                        'examples/js/loaders/GLTFLoader.js':'build/three.min.js'),
                contentType:'application/javascript'}));
        }
        await page.route(/fonts\.googleapis|fonts\.gstatic|cdn\.tailwindcss/,route=>route.abort());
        await page.addInitScript(()=>{
            localStorage.setItem('driver2-menu-preferences-v1',JSON.stringify({models:false,scanlines:false,reducedMotion:true}));
            localStorage.setItem('driver2-graphics-v1',JSON.stringify({preset:'baixo'}));
        });
        await page.goto(base,{waitUntil:'domcontentloaded',timeout:120000});
        await page.waitForFunction(()=>window.DriverBoot&&window.THREE);
        await page.evaluate(()=>DriverBoot.start('ride'));
        await page.waitForFunction(()=>window.DriverGame?.city?.ready&&DriverBoot.sessionReady);
        assert.equal(await page.evaluate(()=>DriverGame.requestCityChange('havana')),true);
        await page.waitForFunction(()=>DriverGame.currentCityKey==='havana'&&DriverGame.openWorld?.places?.length);

        const report=await page.evaluate(()=>{
            const g=DriverGame,city=g.city,car=g.playerCar;
            g.isPaused=true;
            car.x=0;car.z=240;car.heading=0;car.speed=0;
            car.updateTransform();
            const targets=[[-240,560],[0,640],[240,720]];
            const routes=targets.map(([x,z])=>{
                const map=g.worldMap;
                map.show();
                const screen=map.toScreen(x+5,z+18);
                map.clickAt(screen.x,screen.y);
                const snapped=g.openWorld.waypoint;
                const route=g.openWorld.route?.path;
                map.close();
                const back=DriverPursuitNavigation.plan(city,{x,z},car);
                return {snapped,steps:route?.length||0,back:back?.length||0,
                    road:DriverWorldMap.classify(city,x,z)};
            });
            const roads=[...city.outerStreets.edges.values()];
            const dry=roads.every(([a,b])=>DriverOuterStreetNetwork.clear(city,a,b));
            const batches=city.cityGroup.children.map(mesh=>mesh.name);
            car.x=0;car.z=385;car.y=0;car.heading=0;car.speed=0;
            car.damage=0;
            car.updateTransform();
            let leftRoad=false;
            for(let i=0;i<1800&&car.z<682&&!car.isSubmerged;i++){
                car.updatePhysics(1/60,{up:true},city,g.effects,g.audio,true);
                if(car.z>420&&!DriverOuterStreetNetwork.contains(city,car.x,car.z))leftRoad=true;
            }
            const drive={x:car.x,z:car.z,damage:car.damage,submerged:car.isSubmerged,leftRoad};
            g.tanner.setPosition(0,0,car.z,0);
            const save=g.homeSave.capture(g);
            const saved=g.homeSave.write(save)&&g.homeSave.restore(g,g.homeSave.read());
            return {routes,edges:roads.length,dry,batches,drive,
                restored:{saved,car:g.playerCar.z,tanner:g.tanner.group.position.z},
                mission:city.missionStart?.type,
                ground:DriverWorldMap.classify(city,380,680),
                plaza:DriverWorldMap.classify(city,36,600),
                building:DriverWorldMap.classify(city,214,600),
                bound:city.worldBounds.maxZ,
                blockedOutside:city.isPointBlocked(0,745,1,0)};
        });
        console.log(JSON.stringify({...report,batches:report.batches.filter(n=>n.startsWith('havana-'))}));
        assert.equal(report.edges,68);
        assert.ok(report.dry,'todas as ruas aceitam a largura inteira da pista');
        assert.ok(report.routes.every(r=>r.road==='road'&&r.steps>0&&r.back>0&&r.snapped),'GPS conecta os três setores nos dois sentidos');
        assert.equal(report.ground,'ground');
        assert.equal(report.plaza,'sidewalk');
        assert.equal(report.building,'building');
        assert.ok(report.batches.some(n=>n.startsWith('havana-varandas')));
        assert.ok(report.batches.some(n=>n.startsWith('havana-palmeiras')));
        assert.ok(report.batches.some(n=>n.startsWith('havana-armazens')));
        assert.equal(report.bound,744);
        assert.ok(report.blockedOutside);
        assert.ok(report.drive.z>=682&&!report.drive.submerged&&!report.drive.leftRoad);
        assert.equal(report.drive.damage,0);
        assert.equal(report.restored.saved,true);
        assert.equal(report.restored.car,report.drive.z);
        assert.equal(report.restored.tanner,report.drive.z);
        assert.equal(report.mission,'story_havana_lead');
        assert.equal(await page.evaluate(()=>DriverGame.requestCityChange('chicago')),true);
        assert.equal(await page.evaluate(()=>DriverGame.city.outerStreets===DriverGame.city.chicagoOuterStreets),true);
        assert.deepEqual(errors,[]);
    }finally{
        await browser.close();
    }
})().catch(error=>{console.error(error);process.exitCode=1;});
