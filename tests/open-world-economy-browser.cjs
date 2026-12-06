'use strict';
/**
 * Navegador real (CP04-CP07, CP14): estabelecimentos e imóveis validados
 * nas quatro cidades, compra de serviço/carro/imóvel, trabalho de táxi
 * concluído, recompensa sem duplicação, persistência após recarregar e
 * LOD de veículos ativo. Gera capturas em qa-artifacts/open-world/.
 *
 * Execução: servidor estático na raiz + `node tests/open-world-economy-browser.cjs`
 * (DRIVER_THREE_DIR opcional quando o CDN do Three.js estiver bloqueado).
 */
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const dir=path.join(process.cwd(),'qa-artifacts','open-world');
fs.mkdirSync(dir,{recursive:true});
const base=(process.env.DRIVER_QA_URL||'http://127.0.0.1:4173/').replace(/\/?$/,'/');
const threeDir=process.env.DRIVER_THREE_DIR||null;

async function boot(page){
    await page.goto(base,{waitUntil:'domcontentloaded',timeout:120000});
    await page.waitForFunction(()=>window.DriverBoot&&window.THREE);
    await page.evaluate(()=>window.DriverBoot.start('ride'));
    await page.waitForFunction(()=>window.DriverGame?.city?.ready &&
        window.DriverGame?.playerCar && window.DriverBoot.sessionReady &&
        window.DriverGame.openWorld?.places?.length>0);
}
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
    await boot(page);
    // 1) Cada cidade: todos os locais resolvidos em pontos livres e secos.
    for(const city of ['chicago','havana','vegas','rio']){
        if(city!=='chicago'){
            await page.evaluate(c=>window.DriverGame.requestCityChange(c),city);
            await page.waitForFunction(c=>window.DriverGame.currentCityKey===c&&
                window.DriverGame.city.ready&&window.DriverBoot.sessionReady&&
                window.DriverGame.openWorld.cityKey===c,city);
        }
        const r=await page.evaluate(()=>{
            const g=window.DriverGame,ow=g.openWorld,c=g.city;
            return {expected:ow.expectedCount,resolved:ow.resolvedCount,
                spots:ow.spots.length,
                places:ow.places.map(p=>({id:p.id,x:Math.round(p.x),z:Math.round(p.z),
                    blocked:c.isPointBlocked(p.x,p.z,1.2,.3),
                    laneBlocked:c.isPointBlocked(p.lane.x,p.lane.z,1.2,.3),
                    water:!!c.isWaterAt?.(p.x,p.z)}))};
        });
        report.cities[city]=r;
        assert.equal(r.resolved,r.expected,city+': todos os locais posicionados');
        assert(r.spots>=20,city+': destinos de trabalho suficientes');
        for(const p of r.places){
            assert(!p.blocked&&!p.laneBlocked&&!p.water,city+' '+p.id+' em local inválido');
        }
        // Captura: câmera aérea sobre o primeiro estabelecimento.
        await page.evaluate(()=>{
            const g=window.DriverGame,p=g.openWorld.places[0];
            g.playerCar.x=p.lane.x;g.playerCar.z=p.lane.z;g.playerCar.speed=0;
            g.playerCar.heading=p.heading||0;g.playerCar.updateTransform();
        });
        await page.waitForTimeout(1500);
        await page.screenshot({path:path.join(dir,'local-'+city+'.png')});
    }
    // 2) Economia: estado limpo em Chicago.
    await page.evaluate(()=>window.DriverGame.requestCityChange('chicago'));
    await page.waitForFunction(()=>window.DriverGame.currentCityKey==='chicago'&&
        window.DriverGame.city.ready&&window.DriverBoot.sessionReady&&
        window.DriverGame.openWorld.cityKey==='chicago');
    const flow=await page.evaluate(()=>{
        const g=window.DriverGame,ow=g.openWorld,e=ow.economy;
        const out={start:e.balance};
        // Recompensa de missão: paga uma vez, mesmo chamada duas vezes.
        ow.onMissionComplete('story_tipoff');ow.onMissionComplete('story_tipoff');
        out.afterReward=e.balance;
        // Oficina: reparo real do carro do jogador.
        const shop=ow.places.find(p=>p.type==='oficina');
        g.playerCar.x=shop.lane.x;g.playerCar.z=shop.lane.z;g.playerCar.speed=0;
        g.playerCar.damage=40;g.playerCar.damageZones.front=60;
        // R94: o atendimento fica no balcão, dentro do local.
        const prevMode=g.mode;g.mode='on_foot';g.tanner.setVisible(true);
        g.enterInterior(shop.interior);
        const ct=shop.interior.counter;g.tanner.setPosition(ct.x,0,ct.z-1.2,0);
        ow.update(0.016);
        out.near=ow.nearPlace?.id;
        ow.openPanel(ow.nearPlace);
        out.panel=!!document.getElementById('ow-panel');
        out.paused=g.isPaused;
        const r=ow.service('repair');
        out.repair=r.ok;out.damage=g.playerCar.damage;
        // Melhoria de motor muda a física real.
        const before=g.playerCar.maxSpeed;
        ow.service('upgrade','engine');
        g.mode=prevMode;ow.updateFuel(); // a física tunada vale ao voltar a dirigir
        out.engineUp=g.playerCar.maxSpeed>before;
        ow.closePanel();out.unpaused=!g.isPaused;
        g.mode='on_foot';g.leaveInterior();g.mode=prevMode;
        // Sem saldo: compra recusada, saldo intacto.
        const bal=e.balance;
        out.denied=!ow.service('buyProperty','chi-taxi').ok&&e.balance===bal;
        // Imóvel de $2.500 com saldo suficiente amplia a garagem.
        e.credit(5000,'Teste QA','test');
        const cap=g.tannerGarage.capacity;
        out.bought=ow.service('buyProperty','chi-garagem-pequena').ok;
        out.capacity=[cap,g.tannerGarage.capacity];
        // Concessionária: carro vai para a garagem.
        const cars=g.tannerGarage.cars.length;
        out.car=ow.service('buyCar',{model:'sedan78',color:0x2563eb}).ok;
        out.garage=[cars,g.tannerGarage.cars.length];
        // Valores inválidos rejeitados.
        out.invalid=[e.debit(-5).ok,e.debit(NaN).ok,e.credit(Infinity).ok];
        return out;
    });
    report.flow=flow;
    assert.equal(flow.start,500);
    assert.equal(flow.afterReward,500+1500,'recompensa paga uma única vez');
    assert(flow.near&&flow.panel&&flow.paused&&flow.unpaused);
    assert(flow.repair&&flow.damage===0,'reparo real');
    assert(flow.engineUp,'melhoria altera física');
    assert(flow.denied,'compra sem saldo recusada');
    assert(flow.bought&&flow.capacity[1]===flow.capacity[0]+2,'garagem ampliada');
    assert(flow.car&&flow.garage[1]===flow.garage[0]+1,'carro na garagem');
    assert.deepEqual(flow.invalid,[false,false,false]);
    // 3) Trabalho de táxi conduzido até o fim (posicionando o carro).
    const job=await page.evaluate(async()=>{
        const g=window.DriverGame,ow=g.openWorld,e=ow.economy;
        const before=e.balance;
        g.mode='driving';
        const nt=ow.startJob('taxi');          // R94: sem táxi, recusa
        g.playerCar.isTaxi=true;
        const s=ow.startJob('taxi');
        if(!s.ok)return {error:s.error};
        const id=ow.job.id;
        const go=t=>{g.playerCar.x=t.x;g.playerCar.z=t.z;g.playerCar.speed=0;
            g.playerCar.updateTransform();};
        go(ow.jobTarget());for(let i=0;i<90;i++)ow.updateJob(.02);
        const stage=ow.job?.stage;
        go(ow.jobTarget());for(let i=0;i<90;i++)ow.updateJob(.02);
        const done=!ow.job;
        // Reivindicar o mesmo id novamente não paga.
        const dup=e.claimReward(id,999).ok;
        return {stage,done,paid:e.balance-before,dup,needTaxi:!nt.ok};
    });
    report.job=job;
    assert(job.needTaxi,'R94: corrida de táxi exige um táxi');
    assert.equal(job.stage,'deliver');
    assert(job.done&&job.paid>0&&!job.dup,'táxi pago uma vez');
    // 4) Trabalho é cancelado por missão principal.
    const cancel=await page.evaluate(()=>{
        const g=window.DriverGame,ow=g.openWorld;
        g.playerCar.isTaxi=true;ow.startJob('taxi');const had=!!ow.job;
        ow.onMainMissionStart('story_tipoff');
        return {had,cancelled:!ow.job};
    });
    assert(cancel.had&&cancel.cancelled);
    await page.evaluate(()=>{const g=window.DriverGame,ow=g.openWorld;
        ow.openPanel(null);ow.tab='progress';ow.renderPanel();});
    await page.screenshot({path:path.join(dir,'painel-progresso.png')});
    await page.evaluate(()=>window.DriverGame.openWorld.closePanel());
    // 5) Persistência: recarregar a página mantém saldo, imóvel e recompensas.
    const saved=await page.evaluate(()=>window.DriverGame.openWorld.economy.balance);
    await boot(page);
    const after=await page.evaluate(()=>{const ow=window.DriverGame.openWorld;
        const e=ow.economy;
        return {bal:e.balance,owns:e.owns('chi-garagem-pequena'),
            claimed:e.hasClaimed('mission:story_tipoff'),
            cap:window.DriverGame.tannerGarage.capacity,
            reclaim:ow.onMissionComplete('story_tipoff')?.ok};});
    report.persist={saved,...after};
    assert.equal(after.bal,saved);
    assert(after.owns&&after.claimed&&after.cap>=7&&after.reclaim===false);
    // 6) LOD ativo e HUD de dinheiro visível.
    const lod=await page.evaluate(()=>{const g=window.DriverGame;
        DriverGraphicsQuality.updateVehicleLOD(g,performance.now()+1e6);
        return {preset:g._graphicsQuality.id,levels:g.vehicles.map(v=>v._lodLevel||0),
            player:g.playerCar._lodLevel||0,
            hud:document.getElementById('ow-balance')?.textContent};});
    report.lod=lod;
    assert.equal(lod.player,0,'carro do jogador sempre completo');
    assert(lod.levels.some(l=>l>0),'carros distantes simplificados');
    assert(/^\$/.test(lod.hud));
    assert.deepEqual(errors,[],'sem erros de página');
    console.log('OK open-world/economia', JSON.stringify({flow,job,persist:report.persist}));
 }catch(e){report.error=String(e.stack||e);console.error(e);process.exitCode=1;}
 report.errors=errors;
 fs.writeFileSync(path.join(dir,'open-world-report.json'),JSON.stringify(report,null,2));
 await browser.close();
})();
