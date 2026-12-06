'use strict';
/**
 * Sonda de desempenho reprodutível (CP01/CP14).
 *
 * Mede, por cidade: tempo de carga, FPS médio, 1% low, frame time p50/p99,
 * draw calls, triângulos, geometrias/texturas na GPU e heap JS.
 *
 * Uso: node tools/perf-probe.cjs [--label antes] [--preset baixo]
 *      [--seconds 8] [--cities chicago,havana,vegas,rio]
 * Variáveis: DRIVER_QA_URL (padrão http://127.0.0.1:4173/),
 *            DRIVER_THREE_DIR (pasta com build/three.min.js e
 *            examples/js/loaders/GLTFLoader.js r128 quando o CDN não
 *            estiver acessível), CHROME_PATH.
 *
 * IMPORTANTE: em Chromium headless com SwiftShader (renderização por CPU)
 * os números servem apenas para COMPARAR versões na mesma máquina. Não
 * certificam 60 FPS em GTX 1050 nem 30 FPS em Android.
 */
const {chromium}=require('playwright');
const fs=require('node:fs'),path=require('node:path');
const args=process.argv.slice(2);
const opt=(name,def)=>{const i=args.indexOf('--'+name);return i>=0?args[i+1]:def;};
const label=opt('label','probe');
const preset=opt('preset',null);
const seconds=Number(opt('seconds','8'));
const cities=opt('cities','chicago,havana,vegas,rio').split(',');
const base=(process.env.DRIVER_QA_URL||'http://127.0.0.1:4173/').replace(/\/?$/,'/');
const threeDir=process.env.DRIVER_THREE_DIR||null;
const out=path.join(process.cwd(),'qa-artifacts','perf');
fs.mkdirSync(out,{recursive:true});

(async()=>{
 const browser=await chromium.launch({headless:true,
    executablePath:process.env.CHROME_PATH||undefined,args:[
    '--use-gl=angle','--use-angle=swiftshader','--enable-webgl',
    '--ignore-gpu-blocklist','--enable-unsafe-swiftshader',
    '--enable-precise-memory-info']});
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
 // Fontes e Tailwind CDN não afetam a simulação; evitar travar sem rede.
 await page.route(/fonts\.googleapis|fonts\.gstatic|cdn\.tailwindcss/,r=>r.abort());
 await page.addInitScript(p=>{
    localStorage.setItem('driver2-menu-preferences-v1',JSON.stringify({
        models:false,scanlines:false,reducedMotion:true}));
    if(p)localStorage.setItem('driver2-graphics-v1',JSON.stringify({preset:p}));
 },preset);
 const report={label,preset,seconds,date:new Date().toISOString(),
    note:'Chromium headless + SwiftShader (CPU). Comparação relativa apenas.',cities:{}};
 try{
    await page.goto(base,{waitUntil:'domcontentloaded',timeout:120000});
    await page.waitForFunction(()=>window.DriverBoot&&window.THREE);
    const t0=Date.now();
    await page.evaluate(()=>window.DriverBoot.start('ride'));
    await page.waitForFunction(()=>window.DriverGame?.city?.ready &&
        window.DriverGame?.playerCar && window.DriverBoot.sessionReady);
    const firstLoad=Date.now()-t0;
    for(const city of cities){
        const s=Date.now();
        if(city!=='chicago' || Object.keys(report.cities).length){
            await page.evaluate(c=>window.DriverGame.requestCityChange(c),city);
            await page.waitForFunction(c=>window.DriverGame.currentCityKey===c &&
                window.DriverGame.city.ready && window.DriverBoot.sessionReady,city);
        }
        const loadMs=city==='chicago'&&!Object.keys(report.cities).length?firstLoad:Date.now()-s;
        const m=await page.evaluate(async secs=>{
            const g=window.DriverGame;
            g.input.up=true;   // acelera reto para gerar streaming/LOD reais
            const frames=[];let last=performance.now();
            let calls=0,tris=0,n=0;
            await new Promise(res=>{
                const end=last+secs*1000;
                function f(now){
                    frames.push(now-last);last=now;
                    const i=g.renderer.info.render;calls+=i.calls;tris+=i.triangles;n++;
                    if(now<end)requestAnimationFrame(f);else res();
                }
                requestAnimationFrame(f);
            });
            g.input.up=false;
            frames.shift();
            const sorted=[...frames].sort((a,b)=>a-b);
            const avgMs=frames.reduce((a,b)=>a+b,0)/Math.max(1,frames.length);
            const worst=sorted.slice(Math.floor(sorted.length*.99));
            const low1=worst.length?1000/(worst.reduce((a,b)=>a+b,0)/worst.length):0;
            const pct=p=>sorted[Math.min(sorted.length-1,Math.floor(sorted.length*p))]||0;
            const r=Math.round;
            return {frames:frames.length,fpsAvg:+(1000/avgMs).toFixed(2),
                fps1Low:+low1.toFixed(2),frameMsP50:+pct(.5).toFixed(1),
                frameMsP99:+pct(.99).toFixed(1),drawCalls:r(calls/n),
                triangles:r(tris/n),geometries:g.renderer.info.memory.geometries,
                textures:g.renderer.info.memory.textures,
                jsHeapMB:performance.memory?+(performance.memory.usedJSHeapSize/1048576).toFixed(1):null,
                pixelRatio:g.renderer.getPixelRatio(),vehicles:g.vehicles.length,
                graphics:window.DriverGraphicsQuality?.current?.id||null};
        },seconds);
        report.cities[city]={loadMs,...m};
        console.log(city,JSON.stringify(report.cities[city]));
    }
 }catch(e){report.error=String(e).slice(0,500);console.error(e);}
 report.pageErrors=errors.slice(0,20);
 const file=path.join(out,'perf-'+label+'.json');
 fs.writeFileSync(file,JSON.stringify(report,null,2));
 console.log('->',file,'erros de página:',errors.length);
 await browser.close();
 process.exitCode=report.error?1:0;
})();
