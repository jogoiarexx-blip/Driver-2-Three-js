'use strict';
/** Navegador real (R92): controle simulado (navigator.getGamepads) dirige o carro. */
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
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
    localStorage.setItem('driver2-graphics-v1',JSON.stringify({preset:'baixo'}));
    const mk=()=>({id:'Xbox Wireless Controller (STANDARD GAMEPAD)',index:0,connected:true,mapping:'standard',
        axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))});
    window.__pad=mk();
    navigator.getGamepads=()=>[window.__pad,null,null,null];
 });
 try{
    await page.goto(base,{waitUntil:'domcontentloaded',timeout:120000});
    await page.waitForFunction(()=>window.DriverBoot&&window.THREE);
    await page.evaluate(()=>window.DriverBoot.start('ride'));
    await page.waitForFunction(()=>window.DriverGame?.city?.ready&&window.DriverBoot.sessionReady);
    const set=(f)=>page.evaluate(f);
    const read=()=>page.evaluate(()=>{const c=DriverGame.playerCar;return{sp:c.speed,h:c.heading,ax:DriverGame.input.steerAxis,th:DriverGame.input.throttleAxis,paused:DriverGame.isPaused}});
    await page.waitForTimeout(500);
    const r0=await read();
    // Aceleração parcial e esterço analógico
    await set(()=>{__pad.buttons[7]={pressed:true,value:.6};__pad.axes[0]=-.7});
    await page.waitForTimeout(2500);
    const r1=await read();
    assert.ok(r1.sp>r0.sp+1,'RT deve acelerar: '+JSON.stringify([r0,r1]));
    assert.ok(Math.abs(r1.th-.6)<.01&&r1.ax>0,'eixos analógicos expostos');
    assert.notEqual(r1.h.toFixed(2),r0.h.toFixed(2),'stick esquerdo deve esterçar');
    // Soltar tudo zera o analógico
    await set(()=>{__pad.buttons[7]={pressed:false,value:0};__pad.axes[0]=0});
    await page.waitForTimeout(300);
    assert.equal((await read()).th,undefined);
    const tap = async (button) => {
        await page.evaluate(i=>{__pad.buttons[i]={pressed:true,value:1}},button);
        await page.waitForFunction(i=>DriverGame.gamepad.prev[i]===true,button);
        await page.evaluate(i=>{__pad.buttons[i]={pressed:false,value:0}},button);
        await page.waitForFunction(i=>DriverGame.gamepad.prev[i]===false,button);
    };
    await tap(9);
    assert.equal((await read()).paused,true,'Start pausa');
    await tap(9);
    assert.equal((await read()).paused,false,'Start retoma');
    await tap(8);
    assert.equal(await page.evaluate(()=>!!DriverGame.worldMap.open),true,'Select abre o mapa');
    await tap(1);
    assert.equal(await page.evaluate(()=>!!DriverGame.worldMap.open),false,'B fecha o mapa');
    await tap(10);
    assert.equal(await page.evaluate(()=>!!DriverGame.openWorld.panel),true,'L3 abre o painel K');
    // Desconexão libera entradas
    assert.deepEqual(errors,[],'sem erros de página');
    console.log('R92 gamepad browser OK');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)});
