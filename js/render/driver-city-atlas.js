/** Opaque facades and storefronts share one atlas per palette set. */
class DriverCityAtlas {
    static create(images, columns = 2) {
        const canvas = document.createElement('canvas');
        const width = images[0].width, height = images[0].height;
        const gutter = 4;
        canvas.width = width * columns;
        canvas.height = height * 2 ** Math.ceil(Math.log2(Math.ceil(images.length / columns)));
        const ctx = canvas.getContext('2d');
        ctx.imageSmoothingEnabled = false;
        const tiles = images.map((image, i) => {
            const x = (i % columns) * width, y = Math.floor(i / columns) * height;
            const w = width - gutter * 2, h = height - gutter * 2;
            ctx.drawImage(image, x + gutter, y + gutter, w, h);
            ctx.drawImage(canvas, x + gutter, y + gutter, 1, h, x, y + gutter, gutter, h);
            ctx.drawImage(canvas, x + width - gutter - 1, y + gutter, 1, h, x + width - gutter, y + gutter, gutter, h);
            ctx.drawImage(canvas, x, y + gutter, width, 1, x, y, width, gutter);
            ctx.drawImage(canvas, x, y + height - gutter - 1, width, 1, x, y + height - gutter, width, gutter);
            return {
                u: (x + gutter + .5) / canvas.width,
                v: 1 - (y + height - gutter - .5) / canvas.height,
                w: (w - 1) / canvas.width, h: (h - 1) / canvas.height
            };
        });
        const texture = new THREE.CanvasTexture(canvas);
        texture.generateMipmaps = true;
        texture.minFilter = THREE.LinearMipmapLinearFilter;
        texture.magFilter = THREE.NearestFilter;
        texture.userData ||= {};
        texture.userData.driverAdaptiveAnisotropy = true;
        return { texture, tiles };
    }

    static add(parent, parts, model, atlas, material, name) {
        if (!parts.length) return null;
        const position = model.attributes.position, normal = model.attributes.normal, uv = model.attributes.uv;
        const count = parts.length * position.count;
        const vertices = new Float32Array(count * 3), normals = new Float32Array(count * 3);
        const uvs = new Float32Array(count * 2);
        const shading = material.vertexColors ? new Uint8Array(count * 3) : null;
        const Indices = count > 65535 ? Uint32Array : Uint16Array;
        const indices = new Indices(parts.length * model.index.count);
        for (const [index, p] of parts.entries()) {
            const tile = atlas.tiles[p.tile], offset = index * position.count;
            for (let i = 0; i < position.count; i++) {
                const row = offset + i;
                vertices[row * 3] = p.x + position.getX(i) * p.w;
                vertices[row * 3 + 1] = p.y + position.getY(i) * p.h;
                vertices[row * 3 + 2] = p.z + position.getZ(i) * p.d;
                if (shading) {
                    // Suaviza a luz indireta junto à rua sem uma passada de SSAO.
                    const tone = normal.getY(i) > 0 ? 211 : position.getY(i) > 0 ? 255 : 195;
                    shading.fill(tone, row * 3, row * 3 + 3);
                }
                normals[row * 3] = normal.getX(i);
                normals[row * 3 + 1] = normal.getY(i);
                normals[row * 3 + 2] = normal.getZ(i);
                uvs[row * 2] = tile.u + uv.getX(i) * tile.w;
                uvs[row * 2 + 1] = tile.v + uv.getY(i) * tile.h;
            }
            for (let i = 0; i < model.index.count; i++)
                indices[index * model.index.count + i] = offset + model.index.getX(i);
        }
        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute('position', new THREE.BufferAttribute(vertices, 3));
        geometry.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
        geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
        if (shading) geometry.setAttribute('color', new THREE.BufferAttribute(shading, 3, true));
        geometry.setIndex(new THREE.BufferAttribute(indices, 1));
        geometry.computeBoundingSphere();
        const mesh = new THREE.Mesh(geometry, material);
        mesh.name = name;
        mesh.userData.driverAtlasParts = parts.length;
        parent.add(mesh);
        return mesh;
    }

    static facades(city, chunk, group) {
        const key = 'district-facade-atlas';
        if (!city.districtFacadeAtlas) {
            const images = city.preset.palettes.map(({wall, win}, i) =>
                PS1TextureFactory.createBuildingTexture(wall, win, city.preset.id, i).image);
            city.districtFacadeAtlas = this.create(images);
            city.districtTextureCache.set(key, city.districtFacadeAtlas.texture);
            const material = new THREE.MeshLambertMaterial({ map: city.districtFacadeAtlas.texture, vertexColors:true });
            city.districtMaterialCache.set(key, material);
            if (city.preset.id === 'chicago' && typeof DriverCityTextures !== 'undefined')
                DriverCityTextures.watch(city, material, 'facades-chicago');
        }
        const model = this.box ||= new THREE.BoxGeometry(1, 1, 1);
        this.add(group, chunk.buildings.map(b => ({ x:b.x, y:(b.baseY ?? .35) + b.height / 2,
            z:b.z, w:b.width || 38, h:b.height, d:b.depth || 38, tile:b.palette })),
            model, city.districtFacadeAtlas, city.districtMaterialCache.get(key), 'district-facades-' + chunk.id);
    }

    static shops(city, groups, parent) {
        const parts = groups.flatMap((items, tile) => items.map(p => ({ ...p, w:p.width, h:p.height, d:1, tile })));
        if (!parts.length) return { shops:0, batches:0 };
        const key = 'chicago-r2-shop-atlas';
        if (!city.districtShopAtlas) {
            const images = groups.map((_, i) => DriverChicagoStreetTextures.createShopSignTexture(i).image);
            city.districtShopAtlas = this.create(images);
            city.districtTextureCache.set(key, city.districtShopAtlas.texture);
            city.districtMaterialCache.set(key, new THREE.MeshLambertMaterial({
                map:city.districtShopAtlas.texture,side:THREE.DoubleSide,
                emissive:0x8b643f,emissiveIntensity:.56 * (city.chicagoNightState?.level || 0)
            }));
        }
        const model = this.plane ||= new THREE.PlaneGeometry(1, 1);
        this.add(parent, parts, model, city.districtShopAtlas, city.districtMaterialCache.get(key), key);
        return { shops:parts.length, batches:1 };
    }
}
