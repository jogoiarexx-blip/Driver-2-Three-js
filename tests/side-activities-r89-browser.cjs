'use strict';
/**
 * Navegador real (R89): rota A* pelas ruas nas 4 cidades, colecionáveis,
 * atividades (contrarrelógio, guincho, recuperação, perseguição, fuga,
 * drift, estacionamento) no jogo real, estrelas de procurado e capturas.
 */
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const dir=path.join(process.cwd(),'qa-artifacts','r89');
fs.mkdirSync(dir,{recursive:true});
const base=(process.env.DRIVER_QA_URL||'http://127.0.0.1:4173/').replace(/\/?$/,'/');
const threeDir=process.env.DRIVER_THREE_DIR||null;
(async()=>{
 const browser=await chromium.launch({headless:true,
    executablePath:process.env.CHROME_PATH||undefined,args:[
    '--use-gl=angle','--use-angle=swiftshader','--enable-webgl',
    '--ignore-gpu-blocklist','--enable-unsafe-swiftshader']});
 const page=await browser.newPage({viewport:{width:1280,height:720}});
 page.setDefaultTimeout(240000);
 const errors=[];
 page.on('pageerror',e=>errors.push(String(e).slice(0,300)));
 if(threeDir){
    await page.route('**/three.min.js',r=>r.fulfill({contentType:'text/javascript',
        body:fs.readFileSync(path.join(threeDir,'build/three.min.js'))}));
    await page.route('**/GLTFLoader.js',r=>r.fulfill({contentType:'text/javascript',
        body:fs.readFileSync(path.join(threeDir,'examples/js/loaders/GLTFLoader.js'))}));
 }
 if(process.env.THREE_LOCAL){await page.route(/cdnjs\.cloudflare\.com\/ajax\/libs\/three\.js\/r128\/three\.min\.js|cdn\.jsdelivr\.net\/npm\/three@0\.128\.0\/examples\/js\/loaders\/GLTFLoader\.js/,r=>r.fulfill({path:/GLTF/.test(r.request().url())?process.env.THREE_LOCAL+'/examples/js/loaders/GLTFLoader.js':process.env.THREE_LOCAL+'/build/three.min.js',contentType:'application/javascript'}));}
 await page.route(/fonts\.googleapis|fonts\.gstatic|cdn\.tailwindcss/,r=>r.abort());
 await page.addInitScript(()=>{
    localStorage.setItem('driver2-menu-preferences-v1',JSON.stringify({
        models:false,scanlines:false,reducedMotion:true}));
    localStorage.setItem('driver2-graphics-v1',JSON.stringify({preset:'baixo'}));
 });
 const report={cities:{}};
 try{
    await page.goto(base,{waitUntil:'domcontentloaded',timeout:120000});
    await page.waitForFunction(()=>window.DriverBoot&&window.THREE);
    await page.evaluate(()=>window.DriverBoot.start('ride'));
    await page.waitForFunction(()=>window.DriverGame?.city?.ready&&window.DriverBoot.sessionReady&&
        window.DriverGame.openWorld?.places?.length>0);
    // R91: atividades avançadas exigem progresso de campanha.
    await page.evaluate(()=>{const g=window.DriverGame;
        for(const t of ['story_tipoff','story_witness','story_train','story_drop','story_safehouse'])
            g.completedMissions.add(t);});
    for(const city of ['chicago','havana','vegas','rio']){
        if(city!=='chicago'){
            await page.evaluate(c=>window.DriverGame.requestCityChange(c),city);
            await page.waitForFunction(c=>window.DriverGame.currentCityKey===c&&
                window.DriverGame.city.ready&&window.DriverBoot.sessionReady&&
                window.DriverGame.openWorld.cityKey===c,city);
        }
        const r=await page.evaluate(()=>{
            const g=window.DriverGame,ow=g.openWorld;
            const p=ow.playerPos();
            // Destino = estabelecimento mais distante: rota longa real.
            const far=[...ow.places].sort((a,b)=>Math.hypot(b.x-p.x,b.z-p.z)-Math.hypot(a.x-p.x,a.z-p.z))[0];
            ow.setWaypoint(far);
            const t0=performance.now();ow.updateRoute();const ms=performance.now()-t0;
            const path=ow.route?.path;
            // Cada trecho da rota precisa ser dirigível de fato.
            let bad=0;
            if(path)for(let i=1;i<path.length;i++){
                const a=path[i-1],b=path[i];
                if(i<path.length-1&&!DriverPursuitNavigation.edge(g.city,a,b))bad++;
            }
            return {ms:+ms.toFixed(1),nodes:path?.length||0,direct:!!ow.route?.direct,bad,
                straight:Math.round(Math.hypot(far.lane.x-p.x,far.lane.z-p.z)),
                routeMeters:ow.routeMeters(p,ow.navTarget()),
                collectibles:ow.collectibles.length,
                collectiblesValid:ow.collectibles.every(c=>!g.city.isPointBlocked(c.x,c.z,1,.3)&&!g.city.isWaterAt?.(c.x,c.z))};
        });
        report.cities[city]=r;
        assert(!r.direct&&r.nodes>=2,city+': rota A* encontrada');
        assert.equal(r.bad,0,city+': todos os trechos dirigíveis');
        assert(r.routeMeters>=r.straight*.95,city+': rota não é menor que a linha reta');
        assert(r.ms<250,city+': cálculo da rota rápido ('+r.ms+' ms)');
        assert.equal(r.collectibles,6,city+': 6 colecionáveis');
        assert(r.collectiblesValid,city+': colecionáveis em local livre');
        // Mapa em tela cheia: base real, clique → destino + rota pela rua.
        const map=await page.evaluate(()=>{
            const g=window.DriverGame,m=g.worldMap,ow=g.openWorld;
            ow.setWaypoint(null);
            const opened=m.show();
            const paused=g.isPaused;
            const far=[...ow.places].sort((a,b)=>Math.hypot(b.x-ow.playerPos().x,b.z-ow.playerPos().z)-
                Math.hypot(a.x-ow.playerPos().x,a.z-ow.playerPos().z))[0];
            const sp=m.toScreen(far.x,far.z);
            m.clickAt(sp.x,sp.y);
            const way=ow.waypoint?.label,routed=!!ow.route?.path;
            // Clique em área vazia: ajusta para a faixa mais próxima.
            const w=m.toWorld(sp.x+40,sp.y+40);
            const snap=DriverWorldMap.snapToRoad(g.city,w.x,w.z);
            return {opened,paused,buildMs:m.buildMs,base:[m.base.w,m.base.h],way,routed,
                snapOk:!snap||(!g.city.isWaterAt?.(snap.x,snap.z)&&!g.city.isPointBlocked(snap.x,snap.z,1.2,.3))};
        });
        report.cities[city].map=map;
        assert(map.opened&&map.paused,city+': mapa abre e pausa');
        assert(map.way&&map.routed,city+': clique marca destino com rota');
        assert(map.snapOk,city+': marcador ajustado em faixa livre');
        assert(map.buildMs<4000,city+': base do mapa em '+map.buildMs+' ms');
        await page.waitForTimeout(300);
        await page.screenshot({path:path.join(dir,'mapa-'+city+'.png')});
        await page.evaluate(()=>window.DriverGame.worldMap.close());
        assert.equal(await page.evaluate(()=>window.DriverGame.isPaused),false,city+': mapa fecha e despausa');
        await page.evaluate(()=>{window.DriverGame.radarWide=true;});
        await page.waitForTimeout(800);
        await page.locator('#radar-canvas').screenshot({path:path.join(dir,'rota-radar-'+city+'.png')}).catch(()=>{});
        await page.evaluate(()=>{const ow=window.DriverGame.openWorld;ow.setWaypoint(null);window.DriverGame.radarWide=false;});
    }
    await page.evaluate(()=>window.DriverGame.requestCityChange('chicago'));
    await page.waitForFunction(()=>window.DriverGame.currentCityKey==='chicago'&&
        window.DriverGame.city.ready&&window.DriverBoot.sessionReady&&window.DriverGame.openWorld.cityKey==='chicago');
    const acts=await page.evaluate(async()=>{
        const g=window.DriverGame,ow=g.openWorld,e=ow.economy,out={};
        const car=g.playerCar;
        const tick=async(n=30)=>{for(let i=0;i<n;i++){ow.update(.05);}};
        const go=(t,v=car)=>{v.x=t.x;v.z=t.z;v.speed=0;v.updateTransform?.();};
        // Colecionável
        const c=ow.collectibles.find(x=>!x.taken);
        const b0=e.balance;
        if(g.mode!=='driving'){out.mode=g.mode;}
        go(c);await tick(2);
        out.collect=[c.taken,e.balance-b0];
        // Contrarrelógio
        let r=ow.startJob('contrarrelogio');out.trialStart=r.ok||r.error;
        if(r.ok){const j=ow.job;
            for(const s of j.stages){go(s.target);car.speed=20;await tick(1);}
            out.trialDone=!ow.job;}
        // Fuga com o nível de procurado real
        r=ow.startJob('fuga');out.escapeStart=r.ok||r.error;
        out.stars=document.getElementById('ow-wanted')?.textContent;
        ow.refreshHUD();out.stars=document.getElementById('ow-wanted')?.textContent;
        g.felony=0;await tick(140);
        out.escapeDone=!ow.job;
        // Perseguição: suspeito real do trânsito
        r=ow.startJob('perseguicao');out.chaseStart=r.ok||r.error;
        if(r.ok){const s=ow.job.target;s.damage=(s.damage||0)+40;await tick(2);
            out.chaseStage=ow.job?.stage;                        // R95: leve o suspeito à delegacia
            if(ow.job&&ow.job.stages[ow.job.index]?.kind==='goto'){go(ow.job.stages[ow.job.index].target);await tick(40);}
            out.chaseDone=!ow.job;out.jailed=ow.jailed||0;}
        // Recuperação: entrar no carro pedido
        r=ow.startJob('recuperacao');out.recoverStart=r.ok||r.error;
        if(r.ok){const t=ow.job.target;out.parked=t.missionParked;
            const prev=g.playerCar;g.playerCar=t;await tick(2);
            out.recoverStage=ow.job?.stage;
            go(ow.jobTarget(),t);await tick(40);out.recoverDone=!ow.job;
            g.playerCar=prev;}
        // Estacionamento
        r=ow.startJob('estacionamento');out.parkStart=r.ok||r.error;
        if(r.ok){const s=ow.job.stages[0];go(s.target);car.heading=s.heading;await tick(30);out.parkDone=!ow.job;}
        out.paid=e.state.stats.jobsDone;
        out.balance=e.balance;
        return out;
    });
    report.activities=acts;
    assert.equal(acts.collect[0],true);assert.equal(acts.collect[1],250);
    assert.equal(acts.trialStart,true);assert.equal(acts.trialDone,true);
    assert.equal(acts.escapeStart,true);assert.match(acts.stars,/★★★★☆/);
    assert.equal(acts.escapeDone,true);
    assert.equal(acts.chaseStart,true);assert.equal(acts.chaseDone,true);assert.equal(acts.jailed,1,'R95: suspeito preso na cadeia');
    assert.equal(acts.recoverStart,true);assert.equal(acts.parked,true);
    assert.equal(acts.recoverStage,'deliver');assert.equal(acts.recoverDone,true);
    assert.equal(acts.parkStart,true);assert.equal(acts.parkDone,true);
    // Guincho com caminhonete real da frota
    const tow=await page.evaluate(async()=>{
        const g=window.DriverGame,ow=g.openWorld;
        const truck=g.vehicles.find(v=>v.bodyStyle==='truck'&&!v.isPolice&&v!==g.playerCar);
        if(!truck)return {error:'sem caminhonete'};
        const prev=g.playerCar;g.playerCar=truck;truck.missionParked=false;
        const r=ow.startJob('guincho');if(!r.ok){g.playerCar=prev;return {error:r.error};}
        const broken=ow.job.target;
        truck.x=broken.x+6;truck.z=broken.z;truck.speed=0;
        for(let i=0;i<30;i++)ow.update(.05);
        const towed=broken._cp07Towed;
        truck.x+=40;truck.heading=0;ow.update(.05);
        const behind=Math.round(Math.hypot(broken.x-truck.x,broken.z-truck.z)*10)/10;
        ow.cancelJob();
        const released=!broken.missionParked&&!broken._cp07Towed;
        g.playerCar=prev;
        return {towed,behind,released};
    });
    report.tow=tow;
    assert.equal(tow.towed,true);assert.equal(tow.behind,7.5);assert.equal(tow.released,true);
    await page.evaluate(()=>{const ow=window.DriverGame.openWorld;ow.openPanel(null);ow.tab='jobs';ow.renderPanel();});
    await page.screenshot({path:path.join(dir,'painel-atividades.png')});
    await page.evaluate(()=>window.DriverGame.openWorld.closePanel());
    assert.deepEqual(errors,[],'sem erros de página');
    console.log('OK R89',JSON.stringify(report));
 }catch(e){report.error=String(e.stack||e);console.error(e);process.exitCode=1;}
 report.errors=errors;
 fs.writeFileSync(path.join(dir,'r89-report.json'),JSON.stringify(report,null,2));
 await browser.close();
})();
