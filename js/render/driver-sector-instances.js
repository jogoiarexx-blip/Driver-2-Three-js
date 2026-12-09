/** Three r128 culls InstancedMesh against geometry bounds, not instance matrices. */
class DriverSectorInstances {
    static hide(slot) {
        const matrix = new THREE.Matrix4().makeScale(0, 0, 0);
        matrix.setPosition(0, -1000, 0);
        slot.mesh.setMatrixAt(slot.index, matrix);
        slot.mesh.instanceMatrix.needsUpdate = true;
    }

    static geometryFor(parts) {
        const positions = [], normals = [], colors = [], indices = [];
        const vertex = new THREE.Vector3(), direction = new THREE.Vector3();
        const normalMatrix = new THREE.Matrix3();
        for (const { geometry, matrix, color } of parts) {
            const { position, normal } = geometry.attributes;
            const base = positions.length / 3;
            normalMatrix.getNormalMatrix(matrix);
            for (let i = 0; i < position.count; i++) {
                vertex.fromBufferAttribute(position, i).applyMatrix4(matrix);
                direction.fromBufferAttribute(normal, i).applyMatrix3(normalMatrix).normalize();
                positions.push(vertex.x, vertex.y, vertex.z);
                normals.push(direction.x, direction.y, direction.z);
                colors.push(color.r, color.g, color.b);
            }
            for (let i = 0; i < geometry.index.count; i++) indices.push(base+geometry.index.getX(i));
        }
        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
        geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
        geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
        geometry.setIndex(indices);
        geometry.computeBoundingSphere();
        return geometry;
    }

    /** Bake a small opaque assembly once, then instance it by sector. */
    static hardware(parts, locations) {
        const geometry = this.geometryFor(parts.map(([source, x, y, z]) => ({
            geometry:source.geometry, color:source.material.color,
            matrix:new THREE.Matrix4().makeTranslation(x,y,z)
        })));
        const material = new THREE.MeshLambertMaterial({vertexColors:true,color:0xffffff});
        const mesh = new THREE.InstancedMesh(geometry, material, locations.length);
        const matrix = new THREE.Matrix4();
        locations.forEach(([x,z], index) => mesh.setMatrixAt(index, matrix.makeTranslation(x,0,z)));
        return mesh;
    }

    static mergeDistrictTrim(parent, sources, material) {
        const parts = [];
        for (const source of sources) {
            for (let i = 0; i < source.count; i++) {
                const matrix = new THREE.Matrix4(), color = source.material.color.clone();
                source.getMatrixAt(i, matrix);
                if (source.instanceColor) {
                    const tint = new THREE.Color();
                    source.getColorAt(i, tint);
                    color.multiply(tint);
                }
                parts.push({ geometry:source.geometry, matrix, color });
            }
        }
        const mesh = new THREE.Mesh(this.geometryFor(parts), material);
        mesh.name = 'district-opaque-trim';
        parent.add(mesh);
    }

    static add(parent, source, size = 200, origins = null) {
        if (typeof THREE.Box3 !== 'function' || !source.getMatrixAt || !source.count) {
            parent.add(source);
            return { meshes: [source], slots: null };
        }
        const geometry = source.geometry;
        if (!geometry.boundingBox) geometry.computeBoundingBox();
        const baseBounds = geometry.boundingBox;
        const cells = new Map(), slots = new Array(source.count);
        const matrix = new THREE.Matrix4(), bounds = new THREE.Box3(), center = new THREE.Vector3();
        const extent = new THREE.Vector3();
        for (let i = 0; i < source.count; i++) {
            source.getMatrixAt(i, matrix);
            bounds.copy(baseBounds).applyMatrix4(matrix).getCenter(center);
            bounds.getSize(extent);
            const x = origins ? origins[i][0] : center.x, z = origins ? origins[i][1] : center.z;
            // A bridge slab can span several cells. Keep it separate from the local detail.
            const key = Math.max(extent.x,extent.z)>size ? `span-${i}` :
                `${Math.floor(x / size)},${Math.floor(z / size)}`;
            if (!cells.has(key)) cells.set(key, { bounds: new THREE.Box3(), indices: [] });
            const cell = cells.get(key);
            cell.indices.push(i);
            cell.bounds.union(bounds);
        }
        const meshes = [], color = new THREE.Color();
        for (const [key, cell] of cells) {
            // Each cell has its own bounds and shares the actual vertex buffers.
            // All wrappers have the same owner and are released together.
            const view = new THREE.BufferGeometry();
            for (const [name, attribute] of Object.entries(geometry.attributes)) view.setAttribute(name, attribute);
            view.setIndex(geometry.index);
            view.groups = geometry.groups;
            view.setDrawRange(geometry.drawRange.start, geometry.drawRange.count);
            view.boundingBox = cell.bounds;
            view.boundingSphere = cell.bounds.getBoundingSphere(new THREE.Sphere());
            const mesh = new THREE.InstancedMesh(view, source.material, cell.indices.length);
            THREE.Object3D.prototype.copy.call(mesh, source, false);
            mesh.frustumCulled = true;
            mesh.userData = { ...source.userData, driverSector: key, driverSectorSize: size };
            for (const [index, originalIndex] of cell.indices.entries()) {
                source.getMatrixAt(originalIndex, matrix);
                mesh.setMatrixAt(index, matrix);
                if (source.instanceColor) {
                    source.getColorAt(originalIndex, color);
                    mesh.setColorAt(index, color);
                }
                slots[originalIndex] = { mesh, index };
            }
            parent.add(mesh);
            meshes.push(mesh);
        }
        return { meshes, slots };
    }
}
