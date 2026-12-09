'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const os = require('node:os');
const { execFileSync } = require('node:child_process');
const vm = require('node:vm');
const { createCanvas } = require('@napi-rs/canvas');
const esbuild = require('esbuild');
const THREE = require('three');

const root = path.join(__dirname, '..');

async function buildDecoder(vendor) {
    const three = path.dirname(require.resolve('three/package.json'));
    const entry = path.join(three, 'examples/jsm/loaders/KTX2Loader.js');
    await esbuild.build({
        stdin: { resolveDir:root, contents: `import { KTX2Loader } from ${JSON.stringify(entry)};\nTHREE.KTX2Loader = KTX2Loader;` },
        bundle: true, minify: true, legalComments: 'inline', format: 'iife',
        outfile: path.join(vendor, 'driver-ktx2.js'),
        plugins: [{ name: 'reuse-three-r128', setup(build) {
            build.onResolve({ filter: /^three$/ }, () => ({ path: 'three-r128', namespace: 'driver' }));
            build.onLoad({ filter: /.*/, namespace: 'driver' }, () => ({
                contents: Object.keys(THREE).filter(name => /^[$A-Z_a-z][$\w]*$/.test(name))
                    .map(name => `export const ${name} = globalThis.THREE.${name};`).join('\n')
            }));
        } }]
    });
    const basis = path.join(vendor, 'driver-basis');
    await fs.mkdir(basis, { recursive: true });
    for (const file of ['basis_transcoder.js', 'basis_transcoder.wasm', 'README.md'])
        await fs.copyFile(path.join(three, 'examples/js/libs/basis', file), path.join(basis, file));
    await fs.copyFile(path.join(three, 'LICENSE'), path.join(basis, 'THREE-LICENSE.txt'));
}

async function main() {
    const output = path.join(root, 'assets/city-surfaces');
    const vendor = path.join(root, 'js/vendor');
    const temp = await fs.mkdtemp(path.join(os.tmpdir(), 'driver-city-textures-'));
    try {
        const context = vm.createContext({ THREE, document:{ createElement:() => createCanvas(1, 1) } });
        for (const file of ['js/data/city-presets.js', 'js/render/ps1-texture-factory.js',
            'js/render/chicago-street-textures.js', 'js/render/driver-city-atlas.js'])
            vm.runInContext(await fs.readFile(path.join(root, file), 'utf8'), context, { filename:file });
        const images = vm.runInContext(`([
            ...Object.keys(CITY_PRESETS).map(id => ['asphalt-'+id,PS1TextureFactory.createRoadTexture(id).image]),
            ['sidewalk-chicago',DriverChicagoStreetTextures.createSidewalkTexture().image],
            ['curb-chicago',DriverChicagoStreetTextures.createCurbTexture().image],
            ['facades-chicago',DriverCityAtlas.create(CITY_PRESETS.chicago.palettes.map((p,i) =>
                PS1TextureFactory.createBuildingTexture(p.wall,p.win,'chicago',i).image)).texture.image]
        ])`, context);
        const platform = process.platform === 'win32' ? 'win' : process.platform;
        const encoder = process.env.DRIVER_BASIS_ENCODER || path.join(path.dirname(require.resolve('basisu/package.json')),
            'bin', platform, process.arch, platform === 'win' ? 'basisu.exe' : 'basisu');
        await fs.mkdir(output, { recursive:true });
        for (const [name, canvas] of images) {
            const input = path.join(temp, name + '.png');
            const ktx = path.join(output, name + '.ktx2');
            const png = canvas.encodeSync('png');
            const webp = canvas.encodeSync('webp', 100);
            await fs.writeFile(input, png);
            await fs.writeFile(path.join(output, name + '.webp'), webp);
            execFileSync(encoder, ['-file',input,'-output_file',ktx,'-ktx2','-uastc',
                '-uastc_level','3','-mipmap','-linear','-y_flip','-no_alpha','-no_multithreading']);
            const data = await fs.readFile(ktx);
            assert.equal(data.readUInt32LE(20), canvas.width);
            assert.equal(data.readUInt32LE(24), canvas.height);
            assert(data.readUInt32LE(40) > 1, 'KTX2 sem mipmaps');
            console.log(`${name}: PNG ${png.length}, WebP ${webp.length}, KTX2 ${data.length}`);
        }
        await buildDecoder(vendor);
    } finally {
        await fs.rm(temp, { recursive:true, force:true });
    }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
