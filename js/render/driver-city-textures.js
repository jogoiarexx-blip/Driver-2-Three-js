/** Swap in baked surface textures after the procedural city is playable. */
class DriverCityTextures {
    static watch(city, material, name) {
        const state = city.driverSurfaceState ||= { queue:[], pending:false, revision:0 };
        state.queue.push({ material, name });
        this.filter(material.map);
    }

    static filter(texture) {
        texture.userData ||= {};
        texture.userData.driverAdaptiveAnisotropy = true;
        texture.minFilter = texture.isCompressedTexture && texture.mipmaps.length < 2 ?
            THREE.LinearFilter : THREE.LinearMipmapLinearFilter;
    }

    static compatible(renderer) {
        return typeof WebAssembly !== 'undefined' && typeof Worker !== 'undefined' &&
            ['WEBGL_compressed_texture_astc','EXT_texture_compression_bptc',
                'WEBGL_compressed_texture_s3tc','WEBGL_compressed_texture_etc',
                'WEBGL_compressed_texture_etc1','WEBGL_compressed_texture_pvrtc']
                .some(name => renderer.extensions?.has?.(name));
    }

    static loadTranscoder(renderer) {
        this.script ||= new Promise((resolve, reject) => {
            const script = document.createElement('script');
            script.src = './js/vendor/driver-ktx2.js?v=1';
            script.onload = resolve;
            script.onerror = reject;
            document.head.appendChild(script);
        });
        this.loaders ||= new WeakMap();
        if (!this.loaders.has(renderer)) {
            const ready = this.script.then(() => new THREE.KTX2Loader()
                .setTranscoderPath('./js/vendor/driver-basis/').setWorkerLimit(1).detectSupport(renderer));
            this.loaders.set(renderer, ready);
        }
        return this.loaders.get(renderer);
    }

    static async load(renderer, name) {
        const url = './assets/city-surfaces/' + name;
        if (this.compatible(renderer)) {
            try {
                const loader = await this.loadTranscoder(renderer);
                return await loader.loadAsync(url + '.ktx2');
            } catch (_) { /* The WebP has the same dimensions and UVs. */ }
        }
        return new THREE.TextureLoader().loadAsync(url + '.webp');
    }

    static update(game) {
        const city = game.city, state = city?.driverSurfaceState;
        if (!city?.ready || game.loadingActive || game.isPaused || !game.renderer ||
            !state?.queue.length || state.pending) return;
        const entry = state.queue.shift(), original = entry.material.map;
        state.pending = true;
        this.load(game.renderer, entry.name).then(texture => {
            if (city.driverSurfaceState !== state || entry.material.map !== original) {
                texture.dispose();
                return;
            }
            texture.encoding = original.encoding;
            texture.magFilter = original.magFilter;
            texture.wrapS = original.wrapS;
            texture.wrapT = original.wrapT;
            texture.name = entry.name + (texture.isCompressedTexture ? '.ktx2' : '.webp');
            this.filter(texture);
            texture.needsUpdate = true;
            entry.material.map = texture;
            entry.material.needsUpdate = true;
            original.dispose();
            state.revision++;
        }).catch(() => { /* Keep the procedural texture if both files fail. */ })
            .finally(() => { state.pending = false; });
    }
}
