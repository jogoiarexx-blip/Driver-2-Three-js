'use strict';
/**
 * Navegador real (R91): quarteirões típicos em Havana/Vegas/Rio sem
 * bloquear ruas, estabelecimentos e rota A* intactos, civil contorna
 * carro acidentado (IA/física reais), capturas por cidade.
 */
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const dir=path.join(process.cwd(),'qa-artifacts','r91');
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
    localStorage.setItem('driver2-graphics-v1',JSON.stringify({preset:'medio'}));
 });
 const report={cities:{}};
 try{
    await page.goto(base,{waitUntil:'domcontentloaded',timeout:120000});
    await page.waitForFunction(()=>window.DriverBoot&&window.THREE);
    await page.evaluate(()=>window.DriverBoot.start('ride'));
    await page.waitForFunction(()=>window.DriverGame?.city?.ready&&window.DriverBoot.sessionReady);
    for(const city of ['havana','vegas','rio']){
        await page.evaluate(c=>window.DriverGame.requestCityChange(c),city);
        await page.waitForFunction(c=>window.DriverGame.currentCityKey===c&&window.DriverGame.city.ready&&
            window.DriverBoot.sessionReady&&window.DriverGame.openWorld.cityKey===c,city);
        const r=await page.evaluate(()=>{
            const g=window.DriverGame,c=g.city,N=DriverPursuitNavigation;
            const id=c.identityR91;
            // Toda aresta da grade que encosta num quarteirão novo continua dirigível
            // se já era dirigível pela regra de faixas (sem colisor novo na faixa).
            const boxes=c.buildingBoxes.filter(b=>b.identityR91);
            let laneHits=0;
            for(const b of boxes){
                for(const [x,z] of [[b.minX,b.minZ],[b.maxX,b.maxZ],[(b.minX+b.maxX)/2,(b.minZ+b.maxZ)/2]]){
                    const dx=Math.abs(x-Math.round(x/80)*80),dz=Math.abs(z-Math.round(z/80)*80);
                    if(Math.min(dx,dz)<5.3)laneHits++;      // dentro de uma faixa (±4 m + carro)
                }
            }
            let edges=0,ok=0;
            for(let x=-240;x<=240;x+=80)for(let z=-240;z<=240;z+=80)
                for(const [dx,dz] of [[80,0],[0,80]]){
                    const a={x,z},b={x:x+dx,z:z+dz};
                    if(Math.abs(b.x)>240||Math.abs(b.z)>240)continue;
                    edges++;if(N.edge(c,a,b))ok++;
                }
            const ow=g.openWorld;
            return {blocks:id?.blocks||0,boxes:boxes.length,meshes:id?.group?.children.length||0,
                laneHits,edges,drivable:ok,places:[ow.resolvedCount,ow.expectedCount],
                spots:ow.spots.length,collectibles:ow.collectibles.length};
        });
        report.cities[city]=r;
        assert(r.blocks>=15,city+': quarteirões novos ('+r.blocks+')');
        assert(r.meshes<=2,city+': no máximo 2 malhas (draw calls)');
        assert.equal(r.laneHits,0,city+': nenhum colisor novo sobre faixa de rua');
        assert.equal(r.places[0],r.places[1],city+': estabelecimentos posicionados');
        // Rota A* entre extremos da cidade continua existindo.
        const route=await page.evaluate(()=>{const g=window.DriverGame;
            const p=DriverPursuitNavigation.plan(g.city,{x:-236,z:-240},{x:236,z:240});
            return p?p.length:0;});
        report.cities[city].route=route;
        assert(route>=8,city+': rota de ponta a ponta');
        await page.evaluate(()=>{const g=window.DriverGame;g.setWeather('day');});
        await page.waitForTimeout(800);
        await page.screenshot({path:path.join(dir,'cidade-'+city+'.png')});
    }
    // ---------- Civil contorna carro acidentado (IA/física reais) ----------
    const avoid=await page.evaluate(()=>{
        const g=window.DriverGame,c=g.city;
        // Cenário realista: um civil JÁ andando; o destroço surge na faixa
        // dele 22 m à frente. Não mexer na rota do civil (teleportá-lo
        // quebrava a rota da IA). Tentativas inconclusivas (virou antes)
        // passam para o próximo civil.
        const civs=g.vehicles.filter(v=>v!==g.playerCar&&!v.isPolice&&!v.isTarget&&!v.isSecret&&
            !v.scriptedDrive&&v.bodyStyle!=='bus');
        const res={diagnostics:[],tries:0,passed:0,stuck:0,inconclusive:0,overtakes:0,bad:0};
        g.isPaused=true;
        for(const car of civs){
            if(res.passed>=2||res.tries>=8)break;
            const wreck=civs.find(v=>v!==car&&!v._r91used);if(!wreck)break;
            // Aguarda o civil estar rodando numa reta.
            let i=0;for(;i<200&&Math.abs(car.speed)<6;i++){g.updateAIAndCollisions(.05);g.city.update(.05,g.vehicles,()=>{},g.getPlayerPosition());}
            if(Math.abs(car.speed)<6)continue;
            const fx=Math.sin(car.heading),fz=Math.cos(car.heading);
            const wx=car.x+fx*22,wz=car.z+fz*22;
            if(c.isWaterAt?.(wx,wz)||c.isPointBlocked(wx,wz,1.4,.3))continue;
            res.tries++;wreck._r91used=true;
            const saved={x:wreck.x,z:wreck.z,h:wreck.heading,d:wreck.damage};
            wreck.x=wx;wreck.z=wz;wreck.heading=car.heading;wreck.speed=0;wreck.damage=80;wreck.missionParked=true;wreck.updateTransform();
            car._ovt=null;
            let still=0,outcome='inconclusive';
            for(let k=0;k<400;k++){
                g.updateAIAndCollisions(.05);g.city.update(.05,g.vehicles,()=>{},g.getPlayerPosition());
                const along=(car.x-wx)*fx+(car.z-wz)*fz,side=Math.abs((car.x-wx)*fz-(car.z-wz)*fx);
                if(c.isWaterAt?.(car.x,car.z)||c.isPointBlocked(car.x,car.z,.5,.3))res.bad++;
                if(along>10&&side<12){outcome='passed';break;}
                if(side>14&&along<0){outcome='inconclusive';break;}   // virou antes
                if(along>-16&&along<0&&Math.abs(car.speed)<1)still+=.05;else still=0;
                if(still>8){outcome='stuck';break;}
            }
            res.overtakes+=car._ovt?.count||0;
            res[outcome]++;
            res.diagnostics.push({name:car.name,outcome,wx,wz,x:car.x,z:car.z,
                speed:car.speed,blocked:car._ovt?.blocked,time:car._ovt?.time,
                passes:car._ovt?.count,route:g.trafficAI.getRoute(car).target});
            wreck.missionParked=false;wreck.damage=saved.d;wreck.x=saved.x;wreck.z=saved.z;wreck.heading=saved.h;wreck.updateTransform();
        }
        g.isPaused=false;
        return res;
    });
    report.avoid=avoid;
    console.log('R91 traffic',JSON.stringify(avoid));
    assert(avoid.passed>=1,'civil passou pelo carro acidentado ('+JSON.stringify(avoid)+')');
    assert.equal(avoid.stuck,0,'nenhum civil preso atrás do destroço');
    assert(avoid.overtakes>=1,'passou por ultrapassagem');
    assert.equal(avoid.bad,0,'nunca em água ou prédio');
    assert.deepEqual(errors,[]);
    console.log('OK R91',JSON.stringify(report));
 }catch(e){report.error=String(e.stack||e);console.error(e);process.exitCode=1;}
 report.errors=errors;
 fs.writeFileSync(path.join(dir,'r91-report.json'),JSON.stringify(report,null,2));
 await browser.close();
})();
