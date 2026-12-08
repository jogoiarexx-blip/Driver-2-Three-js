'use strict';
const assert=require('node:assert/strict');
const path=require('node:path');
const {chromium}=require('playwright');

(async()=>{
    const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined,
        args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
    try{
        const page=await browser.newPage({viewport:{width:960,height:620}});
        page.setDefaultTimeout(120000);
        const errors=[];
        page.on('pageerror',e=>errors.push(e.message));
        const three=process.env.THREE_LOCAL;
        if(three){
            await page.route('**/three.min.js',r=>r.fulfill({path:path.join(three,'build/three.min.js')}));
            await page.route('**/GLTFLoader.js',r=>r.fulfill({path:path.join(three,'examples/js/loaders/GLTFLoader.js')}));
        }
        await page.route(/fonts\.googleapis|fonts\.gstatic|cdn\.tailwindcss/,r=>r.abort());
        await page.addInitScript(()=>{
            localStorage.setItem('driver2-menu-preferences-v1',JSON.stringify({models:false,reducedMotion:true}));
            localStorage.setItem('driver2-graphics-v1',JSON.stringify({preset:'muito_baixo'}));
        });
        const startChicago=async()=>{
            await page.waitForFunction(()=>window.DriverBoot&&window.THREE);
            await page.locator('#d2-start-story').click();
            await page.waitForFunction(()=>window.DriverGame?.currentCityKey==='chicago'&&
                window.DriverGame.city.ready&&window.DriverBoot.sessionReady);
        };
        await page.goto(process.env.DRIVER_QA_URL||'http://127.0.0.1:4173/',{waitUntil:'domcontentloaded'});
        await startChicago();
        const sequence=await page.evaluate(()=>DriverCampaignFlow.CHICAGO);
        assert.equal(sequence.length,8);
        for(const [i,type] of sequence.entries()){
            assert.equal(await page.evaluate(()=>DriverGame.nextStoryMission()),type);
            const result=await page.evaluate(({type,first})=>{
                const g=DriverGame;
                g.isPaused=true;
                const drive=(x,z)=>{g.mode='driving';Object.assign(g.playerCar,{x,z,speed:0});};
                const start=()=>{
                    g.updateCityNavigation();
                    const marker=g.city.missionStart;
                    drive(marker.x,marker.z);
                    if(!g.activateNearbyMission()||g.missionType!==type)throw Error('Marcador não iniciou '+type);
                    g.briefingDirector.cancel();
                };
                const tick=n=>{for(let frame=0;frame<n&&g.missionActive;frame++)g.updateFelonyAndMissions(.05);};
                start();
                if(first){
                    g.mode='driving';
                    g.playerCar.damage=100;
                    tick(1);
                    if(g.completedMissions.has(type)||g.nextStoryMission()!==type)
                        throw Error('Derrota avançou a campanha');
                    start();
                }
                // Posicionamento controlado nos objetivos para testar o avanço real
                // dos diretores sem chamar diretamente o método de vitória.
                switch(type){
                case 'story_tipoff':
                    g.playerCar=g.targetCar;g.mode='driving';tick(1);
                    break;
                case 'story_witness':
                    drive(g.targetCar.x,g.targetCar.z-35);tick(975);
                    break;
                case 'story_train': {
                    const {x,z,height}=DriverChicagoTrain.PLATFORM;
                    g.trainLine.arrived=true;
                    g.mode='on_foot';g.tanner.setPosition(x,height,z,0);tick(1);
                    break;
                }
                case 'story_drop': {
                    const {x,z}=DriverTailingDropMission.DESTINATION;
                    Object.assign(g.targetCar,{x,z});g.targetCar.scriptedDrive.done=true;
                    drive(x,z-32);tick(110);
                    break;
                }
                case 'story_safehouse': {
                    const {x,z}=g.city.safeHouseZone;
                    g.felony=0;
                    for(const car of g.vehicles)if(car.isPolice){car.x=x+175;car.z=z;}
                    drive(x,z);tick(112);
                    break;
                }
                case 'story_intruder': {
                    const {x,z}=DriverIntruderPursuit.YARD;
                    Object.assign(g.targetCar,{x,z});g.targetCar.scriptedDrive.done=true;
                    drive(x,z-8);tick(36);
                    break;
                }
                case 'story_caine':
                    g.interiorPlace=null;
                    g.mode='on_foot';tick(1);
                    drive(0,26);tick(1);
                    drive(0,84);tick(1);
                    break;
                case 'story_leaving': {
                    const {x,z}=DriverLeavingChicago.STATION;
                    drive(x,z);tick(14);
                    break;
                }
                }
                g.updateCityNavigation();
                const result={completed:g.completedMissions.has(type),steps:g.chapterProgress.chicagoSteps,
                    unlocked:g.chapterProgress.canTravelToHavana(),
                    message:g.missionToastText,city:g.currentCityKey,
                    bridgeOpen:!g.city.bridgeRaised&&!g.city.caineBridgeClosed};
                g.isPaused=false;
                return result;
            },{type,first:i===0});
            assert.equal(result.completed,true,type+' • '+result.message);
            assert.equal(result.steps,i+1,type+' checkpoint');
            assert.equal(result.unlocked,i===7,type+' acesso a Havana');
            if(type==='story_caine')assert.equal(result.bridgeOpen,true);
            console.log(type,result.steps+'/8');
            if(i===3){
                await page.reload({waitUntil:'domcontentloaded'});
                await startChicago();
                assert.equal(await page.evaluate(()=>DriverGame.chapterProgress.chicagoSteps),4);
                assert.equal(await page.evaluate(()=>DriverGame.nextStoryMission()),sequence[4]);
            }
        }
        // O convite de viagem continua disponível após recarregar a página.
        await page.reload({waitUntil:'domcontentloaded'});
        await startChicago();
        const button=page.getByRole('button',{name:'SEGUIR PARA HAVANA (J)'});
        await button.waitFor({state:'visible'});
        await button.click();
        await page.waitForFunction(()=>window.DriverGame?.currentCityKey==='havana'&&
            window.DriverGame.missionType==='story_havana_lead'&&window.DriverGame.missionActive);
        assert.deepEqual(errors,[]);
        console.log('Chicago 8/8: retomada do capítulo, botão visível e Havana iniciada.');
    }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
