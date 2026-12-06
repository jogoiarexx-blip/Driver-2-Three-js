'use strict';
/**
 * Navegador real (R90): com a simulação rodando de verdade,
 *  - o rival da corrida avança pelas ruas sozinho (waypoints A*),
 *    sem entrar em água/prédio, e volta ao trânsito ao cancelar;
 *  - 1★ só engaja viaturas próximas; 4★ engaja todas; o rádio repassa
 *    a posição; nenhuma viatura é teletransportada;
 *  - perfil de dirigibilidade aplicado ao carro do jogador e removido
 *    quando ele volta a ser NPC.
 */
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const dir=path.join(process.cwd(),'qa-artifacts','r90');
fs.mkdirSync(dir,{recursive:true});
const base=(process.env.DRIVER_QA_URL||'http://127.0.0.1:4173/').replace(/\/?$/,'/');
const threeDir=process.env.DRIVER_THREE_DIR||null;
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||undefined,
    args:['--use-gl=angle','--use-angle=swiftshader','--enable-webgl','--ignore-gpu-blocklist','--enable-unsafe-swiftshader']});
 const page=await browser.newPage({viewport:{width:1280,height:720}});
 page.setDefaultTimeout(240000);
 const errors=[];page.on('pageerror',e=>errors.push(String(e).slice(0,300)));
 if(threeDir){
    await page.route('**/three.min.js',r=>r.fulfill({contentType:'text/javascript',body:fs.readFileSync(path.join(threeDir,'build/three.min.js'))}));
    await page.route('**/GLTFLoader.js',r=>r.fulfill({contentType:'text/javascript',body:fs.readFileSync(path.join(threeDir,'examples/js/loaders/GLTFLoader.js'))}));
 }
 if(process.env.THREE_LOCAL){await page.route(/cdnjs\.cloudflare\.com\/ajax\/libs\/three\.js\/r128\/three\.min\.js|cdn\.jsdelivr\.net\/npm\/three@0\.128\.0\/examples\/js\/loaders\/GLTFLoader\.js/,r=>r.fulfill({path:/GLTF/.test(r.request().url())?process.env.THREE_LOCAL+'/examples/js/loaders/GLTFLoader.js':process.env.THREE_LOCAL+'/build/three.min.js',contentType:'application/javascript'}));}
 await page.route(/fonts\.googleapis|fonts\.gstatic|cdn\.tailwindcss/,r=>r.abort());
 await page.addInitScript(()=>{
    localStorage.setItem('driver2-menu-preferences-v1',JSON.stringify({models:false,scanlines:false,reducedMotion:true}));
    localStorage.setItem('driver2-graphics-v1',JSON.stringify({preset:'muito_baixo'}));
 });
 const report={};
 try{
    await page.goto(base,{waitUntil:'domcontentloaded',timeout:120000});
    await page.waitForFunction(()=>window.DriverBoot&&window.THREE);
    await page.evaluate(()=>window.DriverBoot.start('ride'));
    await page.waitForFunction(()=>window.DriverGame?.city?.ready&&window.DriverBoot.sessionReady&&window.DriverGame.openWorld?.places?.length>0);
    // R91: atividades avançadas exigem progresso de campanha.
    await page.evaluate(()=>{const g=window.DriverGame;
        for(const t of ['story_tipoff','story_witness','story_train','story_drop','story_safehouse'])
            g.completedMissions.add(t);});
    // ---------- Corrida: rival dirigindo de verdade ----------
    const start=await page.evaluate(()=>{
        const g=window.DriverGame,ow=g.openWorld;
        let r=ow.startJob('corrida');
        if(!r.ok)return {retry:true,error:r.error};
        const rv=ow.job.rival;
        window.__race={x:rv.x,z:rv.z,px:rv.x,pz:rv.z,traveled:0,maxWater:0,maxBlocked:0,samples:0,
            remaining0:DriverSideActivities.raceStanding(ow.job,ow.playerPos()).rival};
        window.__raceTimer=setInterval(()=>{
            const c=g.city;window.__race.samples++;
            window.__race.traveled+=Math.hypot(rv.x-window.__race.px,rv.z-window.__race.pz);
            window.__race.px=rv.x;window.__race.pz=rv.z;
            if(c.isWaterAt?.(rv.x,rv.z))window.__race.maxWater++;
            if(c.isPointBlocked(rv.x,rv.z,.6,.3))window.__race.maxBlocked++;
        },250);
        return {ok:true,waypoints:rv.scriptedDrive.waypoints.length,maxSpeed:rv.scriptedDrive.maxSpeed};
    });
    let tries=0;
    while(start.retry&&tries++<10){
        await page.waitForTimeout(1500);
        Object.assign(start,await page.evaluate(()=>({retry:!window.DriverGame.openWorld.startJob('corrida').ok})));
        if(!start.retry)Object.assign(start,await page.evaluate(()=>{
            const g=window.DriverGame,ow=g.openWorld,rv=ow.job.rival;
            window.__race={x:rv.x,z:rv.z,px:rv.x,pz:rv.z,traveled:0,maxWater:0,maxBlocked:0,samples:0,
                remaining0:DriverSideActivities.raceStanding(ow.job,ow.playerPos()).rival};
            window.__raceTimer=setInterval(()=>{const c=g.city;const w=window.__race;w.samples++;
                w.traveled+=Math.hypot(rv.x-w.px,rv.z-w.pz);w.px=rv.x;w.pz=rv.z;
                if(c.isWaterAt?.(rv.x,rv.z))w.maxWater++;
                if(c.isPointBlocked(rv.x,rv.z,.6,.3))w.maxBlocked++;},250);
            return {ok:true,error:null};}));
    }
    report.raceStart=start;
    assert(start.ok,start.error);
    // 30 s simulados com a IA, física e colisões REAIS do motor
    // (renderização pausada: o SwiftShader a ~8 FPS não deixa avaliar).
    await page.evaluate(()=>{
        const g=window.DriverGame,ow=g.openWorld,rv=ow.job.rival,w=window.__race,c=g.city;
        clearInterval(window.__raceTimer);
        g.isPaused=true;
        for(let i=0;i<600;i++){
            g.updateAIAndCollisions(.05);
            g.city.update(.05,g.vehicles,()=>{},g.getPlayerPosition());  // semáforos andam
            ow.update(.05);
            w.traveled+=Math.hypot(rv.x-w.px,rv.z-w.pz);w.px=rv.x;w.pz=rv.z;
            if(i%5===0){w.samples++;
                if(c.isWaterAt?.(rv.x,rv.z))w.maxWater++;
                if(c.isPointBlocked(rv.x,rv.z,.6,.3))w.maxBlocked++;}
            if(!ow.job)break;
        }
        g.isPaused=false;
    });
    const race=await page.evaluate(()=>{
        const g=window.DriverGame,ow=g.openWorld,j=ow.job;
        if(!j)return {gone:true,traveled:window.__race.traveled};
        const rv=j.rival,sd=rv.scriptedDrive;
        const out={moved:Math.round(window.__race.traveled),
            index:sd?.index,total:sd?.waypoints.length,
            standing:DriverSideActivities.raceStanding(j,ow.playerPos()),
            hud:document.getElementById('ow-job')?.textContent,replans:j.rivalReplans||0,
            leftAtReplan:j.rivalLeftAtReplan??null,...window.__race};
        ow.cancelJob();
        out.released=rv.scriptedDrive===undefined;
        return out;
    });
    report.race=race;
    assert(!race.gone,'corrida não pode terminar sozinha (jogador parado: tempo 30 s < limite)');
    assert(race.moved>250,'rival percorreu '+race.moved+' m em 30 s simulados');
    // Após um desvio a rota fica mais longa: medir a partir do replanejamento.
    const ref=race.leftAtReplan??race.remaining0;
    assert(race.standing.rival<ref-20,
        'rival avançou rumo à chegada ('+ref+' → '+race.standing.rival+' m)');
    assert.equal(race.maxWater,0,'rival nunca na água');
    assert(race.maxBlocked<=1,'rival não atravessa prédios');
    assert.match(race.hud,/LUGAR/);
    assert(race.released);
    // ---------- Despacho policial por estrelas ----------
    const police=await page.evaluate(async()=>{
        const g=window.DriverGame;
        const cops=g.vehicles.filter(v=>v.isPolice&&v!==g.playerCar);
        const pos=g.getPlayerPosition();
        const before=cops.map(c=>({x:c.x,z:c.z}));
        cops.forEach(c=>c._dispatchEngaged=false);
        g.felony=30;   // 2★
        await new Promise(r=>setTimeout(r,1500));
        const dist=cops.map(c=>Math.hypot(c.x-pos.x,c.z-pos.z));
        const two={engaged:cops.filter(c=>c._dispatchEngaged).length,
            far:cops.filter((c,i)=>dist[i]>260&&!c._dispatchEngaged).length,
            farTotal:dist.filter(d=>d>260).length};
        g.felony=80;   // 4★
        await new Promise(r=>setTimeout(r,1500));
        const four=cops.filter(c=>c._dispatchEngaged).length;
        // Teletransporte: nenhum salto > 40 m em 3 s.
        const jumps=cops.map((c,i)=>Math.hypot(c.x-before[i].x,c.z-before[i].z));
        // The HUD uses simulation time, which advances slowly under SwiftShader.
        const waitForSimulation = async (ready, description) => {
            const deadline = performance.now() + 10000;
            while (!ready()) {
                if (performance.now() >= deadline) throw new Error(description);
                await new Promise(requestAnimationFrame);
            }
        };
        await waitForSimulation(
            () => document.getElementById('ow-wanted')?.textContent === '\u2605\u2605\u2605\u2605\u2606',
            'Wanted HUD did not update to four stars'
        );
        const radio={...g.policeRadio};
        const stars=document.getElementById('ow-wanted')?.textContent;
        const state=document.getElementById('ow-wanted-state')?.textContent;
        g.felony=0;
        await waitForSimulation(
            () => cops.every(c=>!c._dispatchEngaged),
            'Police dispatch did not clear at zero wanted level'
        );
        const cleared=cops.every(c=>!c._dispatchEngaged);
        return {cops:cops.length,two,four,maxJump:Math.round(Math.max(...jumps)),radio,stars,state,cleared};
    });
    report.police=police;
    assert(police.cops>=1);
    assert.equal(police.four,police.cops,'4★: todas as viaturas respondem');
    if(police.two.farTotal)assert.equal(police.two.far,police.two.farTotal,'2★: distantes não respondem');
    assert(police.maxJump<60,'sem teletransporte ('+police.maxJump+' m)');
    assert.match(police.stars,/★★★★☆/);
    assert.match(police.state,/AVISTADO|BUSCA/);
    assert(police.cleared,'engajamento termina ao zerar o procurado');
    // ---------- Dirigibilidade por carroceria ----------
    const handling=await page.evaluate(()=>{
        const g=window.DriverGame,ow=g.openWorld;
        const prev=g.playerCar;
        const truck=g.vehicles.find(v=>v.bodyStyle==='truck'&&!v.isPolice&&v!==prev);
        if(!truck)return {skip:true};
        g.playerCar=truck;ow.updateFuel();
        const t={brake:truck.brakeMultiplier,grip:truck.gripMultiplier};
        g.playerCar=prev;ow.updateFuel();
        const restored=truck.brakeMultiplier===undefined&&truck.gripMultiplier===undefined;
        return {t,mine:{brake:prev.brakeMultiplier,grip:prev.gripMultiplier},restored};
    });
    report.handling=handling;
    if(!handling.skip){
        assert(handling.t.brake<1&&handling.t.grip<1,'utilitário freia/adere menos');
        assert(handling.restored,'NPC volta à física original');
    }
    await page.screenshot({path:path.join(dir,'r90-hud.png')});
    assert.deepEqual(errors,[]);
    console.log('OK R90',JSON.stringify(report));
 }catch(e){report.error=String(e.stack||e);console.error(e);process.exitCode=1;}
 report.errors=errors;
 fs.writeFileSync(path.join(dir,'r90-report.json'),JSON.stringify(report,null,2));
 await browser.close();
})();
