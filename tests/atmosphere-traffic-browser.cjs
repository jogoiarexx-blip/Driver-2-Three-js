'use strict';
// Run against a local HTTP server as in tools/perf-probe.cjs.
const assert = require('node:assert/strict');
const path = require('node:path');
const {chromium} = require('playwright');

(async () => {
    const browser = await chromium.launch({
        executablePath:process.env.CHROME_PATH || undefined,
        args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']
    });
    try {
        const page = await browser.newPage({viewport:{width:960,height:540}});
        page.setDefaultTimeout(120000);
        const errors = [];
        page.on('pageerror', e => errors.push(e.message));
        page.on('console', msg => {
            if (/Shader Error|VALIDATE_STATUS|shader failed/i.test(msg.text())) errors.push(msg.text());
        });
        const three = process.env.THREE_LOCAL || process.env.DRIVER_THREE_DIR;
        if (three) {
            for (const file of ['build/three.min.js','examples/js/loaders/GLTFLoader.js']) {
                await page.route('**/'+path.basename(file), route => route.fulfill({
                    path:path.join(three,file),contentType:'text/javascript'
                }));
            }
        }
        await page.route(/fonts\.googleapis|fonts\.gstatic|cdn\.tailwindcss/, r => r.abort());
        await page.addInitScript(() => {
            localStorage.setItem('driver2-graphics-v1',JSON.stringify({preset:'baixo'}));
            localStorage.setItem('driver2-menu-preferences-v1',JSON.stringify({models:false,scanlines:false}));
        });
        await page.goto(process.env.DRIVER_QA_URL || 'http://127.0.0.1:4173/');
        await page.waitForFunction(() => window.DriverBoot && window.THREE);
        await page.evaluate(() => window.DriverBoot.start('ride'));
        await page.waitForFunction(() => window.DriverBoot.sessionReady && window.DriverGame.city.ready);
        const result = await page.evaluate(() => {
            const g = window.DriverGame, camera = g.camera;
            g.isPaused = true;
            const sky = g.scene.getObjectByName('driver-atmosphere');
            const initialMap = sky.material.uniforms.clouds.value;
            const light = [];
            for (const mode of ['day','dusk','night','rain']) {
                g.dayNight.setWeather(mode);
                g.renderer.render(g.scene,camera);
                light.push(DriverBuildingFacadeR92.night.value);
            }
            const ped = g.pedManager.pedestrians[0];
            ped.mesh.visible = true;
            ped.mesh.position.set(0,0,0);
            camera.position.set(0,2,16);
            const visibility = [];
            for (const z of [0,32,0]) {
                camera.lookAt(0,2,z);
                g.renderer.render(g.scene,camera);
                visibility.push([ped.viewGate.visible,ped.mesh.visible]);
            }
            const proxies = [];
            for (const bodyStyle of ['muscle','truck','limo','bus','motorcycle']) {
                const car = {bodyStyle,root:new THREE.Group(),color:0x177acf};
                const other = {...car,root:new THREE.Group()};
                const proxy = DriverGraphicsQuality.proxyFor(car);
                const second = DriverGraphicsQuality.proxyFor(other);
                car.color = 0xfe2131;
                const repainted = DriverGraphicsQuality.proxyFor(car);
                const colors = obj => [...obj.geometry.attributes.color.array.slice(0,3)];
                proxies.push({bodyStyle, single:proxy.isMesh && !proxy.children.length,
                    stable:proxy===repainted && car.root.children.length===1,
                    paint:colors(proxy),other:colors(second),shared:proxy.material===second.material});
            }
            const pole = g.city.destructibleProps.find(p => p.signSlots?.some(
                slot => slot.mesh.name === 'driver-stop-signs'));
            DriverStreetFurniture.hidePole(pole);
            const signsHidden = pole.signSlots.every(({mesh,index}) => {
                const m = new THREE.Matrix4();
                mesh.getMatrixAt(index,m);
                return m.elements[13] === -1000;
            });
            return {light,visibility,proxies,signsHidden,
                stableClouds:initialMap===sky.material.uniforms.clouds.value,
                bytes:initialMap.image.data.length};
        });
        assert.deepEqual(result.visibility,[[true,true],[false,true],[true,true]]);
        assert.ok(result.signsHidden);
        assert.equal(result.light[0],0);
        assert.equal(result.light[2],1);
        assert.ok(result.stableClouds && result.bytes===65536);
        for (const item of result.proxies) {
            assert.ok(item.single && item.stable && item.shared,item.bodyStyle);
            assert.deepEqual(item.paint,[254,33,49]);
            assert.deepEqual(item.other,[23,122,207]);
        }
        assert.deepEqual(errors,[]);
        console.log('Atmosfera, visibilidade e pintura dos cinco tipos de veículo OK');
    } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode=1; });
