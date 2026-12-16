/** One camera-centred sky, shared across city changes. No extra rendering pass. */
class DriverAtmosphere {
    // Periodic value noise. Bake the octaves once, independent of gameplay RNG.
    static cloudField(size = 256) {
        const field = new Float32Array(size * size);
        let seed = 3941;
        const smooth = x => x*x*(3-2*x);
        for (let cells = 8, gain = .51; cells <= 128; cells *= 2, gain *= .5) {
            const grid = new Float32Array(cells*cells);
            for (let i = 0; i < grid.length; i++) {
                seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
                grid[i] = seed / 4294967296;
            }
            const step = cells / size;
            for (let y = 0; y < size; y++) {
                const row = Math.floor(y*step), fy = smooth(y*step-row);
                const a = row*cells, b = ((row+1)%cells)*cells;
                for (let x = 0; x < size; x++) {
                    const left = Math.floor(x*step), right = (left+1)%cells;
                    const fx = smooth(x*step-left);
                    const top = grid[a+left]*(1-fx) + grid[a+right]*fx;
                    const bottom = grid[b+left]*(1-fx) + grid[b+right]*fx;
                    field[y*size+x] += gain * (top*(1-fy) + bottom*fy);
                }
            }
        }
        return Uint8Array.from(field, v => Math.round(v*255));
    }

    constructor(game, horizon) {
        const texture = new THREE.DataTexture(DriverAtmosphere.cloudField(), 256, 256,
            game.renderer.capabilities.isWebGL2 ? THREE.RedFormat : THREE.LuminanceFormat);
        texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
        texture.magFilter = THREE.LinearFilter;
        texture.minFilter = THREE.LinearMipmapLinearFilter;
        texture.generateMipmaps = true;
        texture.needsUpdate = true;
        this.uniforms = {
            clouds: {value:texture}, horizon: {value:horizon},
            zenith: {value:new THREE.Color()}, sunDir: {value:new THREE.Vector3()},
            weather: {value:new THREE.Vector3()}, drift: {value:0}
        };
        const material = new THREE.ShaderMaterial({
            side:THREE.BackSide, depthWrite:false, fog:false, toneMapped:false,
            uniforms:this.uniforms,
            vertexShader:`
                varying vec3 direction;
                void main(){
                    direction = position;
                    vec4 clip = projectionMatrix * vec4(mat3(viewMatrix)*position, 1.);
                    gl_Position = clip.xyww;
                }`,
            fragmentShader:`
                varying vec3 direction;
                uniform sampler2D clouds;
                uniform vec3 horizon, zenith, sunDir, weather;
                uniform float drift;
                void main(){
                    vec3 ray = normalize(direction);
                    float h = max(0.,ray.y);
                    float day = weather.x, dusk = weather.y, rain = weather.z;
                    float light = max(dot(ray,sunDir),0.);
                    float halo = light*light;
                    halo *= halo;
                    halo *= halo;
                    vec3 sky = mix(horizon,zenith,1.-exp(-4.*h));
                    vec2 uv = ray.xz * (.135/(h+.18)) + vec2(drift,0.);
                    float density = texture2D(clouds,uv).r;
                    float cover = smoothstep(.46-.19*rain,.79,density);
                    vec3 mist = mix(vec3(.18,.23,.33),vec3(1.,.97,.92),day);
                    mist = mix(mist,vec3(1.,.60,.38),dusk*.75);
                    mist = mix(mist, horizon*.63, rain);
                    sky = mix(sky,mist,cover*smoothstep(.0,.22,h)*(.56+.25*rain));
                    vec3 glow = mix(vec3(.18,.14,.075),vec3(.55,.24,.075),dusk);
                    sky += glow*(halo*.45+halo*halo*halo)*max(day,dusk)*(1.-rain);
                    gl_FragColor = vec4(sky,1.);
                }`
        });
        const mesh = new THREE.Mesh(new THREE.BoxGeometry(2,2,2),material);
        mesh.name = 'driver-atmosphere';
        mesh.frustumCulled = false;
        mesh.renderOrder = 10000; // after opaque streets, before transparent sprites
        game.scene.add(mesh);
    }

    update(time, daylight, height, rain, x, y, z) {
        const u = this.uniforms;
        const dusk = 1 - DriverDayNightCycle.smooth(.015,.42,Math.abs(height-.07));
        u.zenith.value.setHex(0x040919).lerp(this.uniforms.horizon.value,daylight*.54)
            .lerp(DriverAtmosphere.blue,daylight*.62)
            .lerp(DriverAtmosphere.indigo,dusk*.78);
        if (rain) u.zenith.value.lerp(DriverAtmosphere.storm,.75);
        u.sunDir.value.set(x,y,z);
        u.weather.value.set(daylight,dusk,rain?1:0);
        u.drift.value = time; // one repeat per in-game day, seamless at midnight
    }
    static blue = new THREE.Color(0x458ed1);
    static indigo = new THREE.Color(0x384774);
    static storm = new THREE.Color(0x172535);
}
