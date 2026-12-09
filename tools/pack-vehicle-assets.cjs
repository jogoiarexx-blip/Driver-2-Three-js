'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { crc32, deflateSync, gzipSync, inflateSync } = require('node:zlib');
const { MeshoptEncoder, MeshoptDecoder } = require('meshoptimizer');

const EXTENSION = 'EXT_meshopt_compression';
const JSON_CHUNK = 0x4e4f534a;
const BIN_CHUNK = 0x004e4942;
const TYPE_BYTES = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
const COMPONENT_BYTES = { 5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4 };

function align(value, stride = 4) {
    return Math.ceil(value / stride) * stride;
}

function readGLB(bytes) {
    assert.equal(bytes.toString('ascii', 0, 4), 'glTF');
    assert.equal(bytes.readUInt32LE(4), 2);
    assert.equal(bytes.readUInt32LE(8), bytes.length);
    const jsonLength = bytes.readUInt32LE(12);
    const binHeader = 20 + jsonLength;
    assert.equal(bytes.readUInt32LE(16), JSON_CHUNK);
    assert.equal(bytes.readUInt32LE(binHeader + 4), BIN_CHUNK);
    assert.equal(binHeader + 8 + bytes.readUInt32LE(binHeader), bytes.length);
    return {
        gltf: JSON.parse(bytes.toString('utf8', 20, binHeader)),
        binary: bytes.subarray(binHeader + 8)
    };
}

function writeGLB(gltf, binary) {
    const json = Buffer.from(JSON.stringify(gltf));
    const jsonLength = align(json.length);
    const binHeader = 20 + jsonLength;
    const binLength = align(binary.length);
    const bytes = Buffer.alloc(binHeader + 8 + binLength);
    bytes.write('glTF', 0, 'ascii');
    bytes.writeUInt32LE(2, 4);
    bytes.writeUInt32LE(bytes.length, 8);
    bytes.writeUInt32LE(jsonLength, 12);
    bytes.writeUInt32LE(JSON_CHUNK, 16);
    bytes.fill(0x20, 20, binHeader);
    json.copy(bytes, 20);
    bytes.writeUInt32LE(binLength, binHeader);
    bytes.writeUInt32LE(BIN_CHUNK, binHeader + 4);
    binary.copy(bytes, binHeader + 8);
    return bytes;
}

function viewLayouts(gltf) {
    const layouts = new Map();
    for (const mesh of gltf.meshes) {
        for (const primitive of mesh.primitives) {
            for (const index of [...Object.values(primitive.attributes), primitive.indices]) {
                const accessor = gltf.accessors[index];
                const view = gltf.bufferViews[accessor?.bufferView];
                if (!view || accessor.sparse) continue;
                const size = TYPE_BYTES[accessor.type] * COMPONENT_BYTES[accessor.componentType];
                if (!size) continue;
                const indexed = index === primitive.indices && [2, 4].includes(size);
                // Packed short/byte vectors keep their original accessor layout. Group adjacent
                // elements only inside the codec to meet its four-byte alignment requirement.
                const stride = indexed ? size : view.byteStride ?? (size % 4 ? size * (size % 2 ? 4 : 2) : size);
                const layout = { stride, mode: indexed ? 'INDICES' : 'ATTRIBUTES' };
                const previous = layouts.get(accessor.bufferView);
                if (previous === undefined) layouts.set(accessor.bufferView, layout);
                else if (!previous || previous.stride !== stride || previous.mode !== layout.mode)
                    layouts.set(accessor.bufferView, null);
            }
        }
    }
    for (const image of gltf.images ?? []) layouts.delete(image.bufferView);
    return layouts;
}

function readPNG(bytes) {
    assert.equal(bytes.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
    const chunks = [];
    let offset = 8;
    while (offset + 12 <= bytes.length) {
        const length = bytes.readUInt32BE(offset);
        const type = bytes.toString('ascii', offset + 4, offset + 8);
        const end = offset + 12 + length;
        assert(end <= bytes.length);
        chunks.push({ type, data: bytes.subarray(offset + 8, end - 4), raw: bytes.subarray(offset, end) });
        offset = end;
        if (type === 'IEND') break;
    }
    assert.equal(chunks.at(-1)?.type, 'IEND');
    const scanlines = inflateSync(Buffer.concat(chunks.filter(chunk => chunk.type === 'IDAT').map(chunk => chunk.data)));
    return { signature: bytes.subarray(0, 8), chunks, scanlines, trailing: bytes.subarray(offset) };
}

function packPNG(bytes) {
    const { signature, chunks, scanlines, trailing } = readPNG(bytes);
    const compressed = deflateSync(scanlines, { level: 9 });
    const replacement = Buffer.alloc(compressed.length + 12);
    replacement.writeUInt32BE(compressed.length, 0);
    replacement.write('IDAT', 4, 'ascii');
    compressed.copy(replacement, 8);
    replacement.writeUInt32BE(crc32(replacement.subarray(4, replacement.length - 4)), replacement.length - 4);
    const images = chunks.filter((chunk, index) => chunk.type !== 'IDAT' || chunks[index - 1]?.type !== 'IDAT');
    const packed = Buffer.concat([signature, ...images.map(chunk => chunk.type === 'IDAT' ? replacement : chunk.raw), trailing]);
    return packed.length < bytes.length ? packed : bytes;
}

function pack(original) {
    const { gltf, binary } = readGLB(original);
    assert.equal(gltf.buffers.length, 1);
    assert.equal(gltf.buffers[0].uri, undefined);
    assert(!gltf.extensionsUsed?.includes(EXTENSION));

    const layouts = viewLayouts(gltf), parts = [];
    const pngViews = new Set(gltf.images?.filter(image => image.mimeType === 'image/png').map(image => image.bufferView));
    let packedOffset = 0, decodedOffset = 0;
    const append = data => {
        const offset = packedOffset;
        const padding = align(data.length) - data.length;
        parts.push(data, Buffer.alloc(padding));
        packedOffset += data.length + padding;
        return offset;
    };

    for (const [index, view] of gltf.bufferViews.entries()) {
        assert.equal(view.buffer, 0);
        const start = view.byteOffset ?? 0;
        const raw = binary.subarray(start, start + view.byteLength);
        assert.equal(raw.length, view.byteLength);
        if (pngViews.has(index)) {
            const png = packPNG(raw);
            view.byteLength = png.length;
            view.byteOffset = append(png);
            continue;
        }
        const layout = layouts.get(index);
        if (layout) {
            const { stride, mode } = layout;
            const padded = Buffer.alloc(align(raw.length, stride));
            raw.copy(padded);
            const count = padded.length / stride;
            const compressed = Buffer.from(MeshoptEncoder.encodeGltfBuffer(padded, count, stride, mode));
            // GH Pages applies gzip to both files. Skip encodings that make
            // the already-compressed HTTP response larger.
            if (align(compressed.length) < align(raw.length) &&
                gzipSync(compressed).length + 128 < gzipSync(raw).length) {
                view.buffer = 1;
                view.byteOffset = decodedOffset;
                view.byteLength = padded.length;
                view.extensions = { ...view.extensions, [EXTENSION]: {
                    buffer: 0, byteOffset: append(compressed), byteLength: compressed.length,
                    byteStride: stride, count, mode
                } };
                decodedOffset += align(padded.length);
                continue;
            }
        }
        view.byteOffset = append(raw);
    }
    assert(decodedOffset > 0, 'Nenhum buffer comprimido');
    gltf.buffers[0].byteLength = packedOffset;
    gltf.buffers.push({ byteLength: decodedOffset, extensions: { [EXTENSION]: { fallback: true } } });
    gltf.extensionsUsed = [...(gltf.extensionsUsed ?? []), EXTENSION];
    gltf.extensionsRequired = [...(gltf.extensionsRequired ?? []), EXTENSION];
    return writeGLB(gltf, Buffer.concat(parts, packedOffset));
}

function verify(original, packed) {
    const before = readGLB(original), after = readGLB(packed);
    const { bufferViews: rawViews, buffers: rawBuffers, ...rawJSON } = before.gltf;
    const { bufferViews: packedViews, buffers: packedBuffers, ...packedJSON } = after.gltf;
    assert.equal(packedBuffers.length, rawBuffers.length + 1);
    for (const key of ['extensionsUsed', 'extensionsRequired']) {
        packedJSON[key] = packedJSON[key].filter(name => name !== EXTENSION);
        if (!Object.hasOwn(rawJSON, key)) delete packedJSON[key];
    }
    assert.deepEqual(packedJSON, rawJSON);
    assert.equal(packedViews.length, rawViews.length);
    for (const [index, view] of rawViews.entries()) {
        const sourceOffset = view.byteOffset ?? 0;
        const source = before.binary.subarray(sourceOffset, sourceOffset + view.byteLength);
        const packedView = packedViews[index], extension = packedView.extensions?.[EXTENSION];
        if (extension) {
            const { byteOffset, byteLength, byteStride, count, mode } = extension;
            const decoded = Buffer.alloc(count * byteStride);
            MeshoptDecoder.decodeGltfBuffer(decoded, count, byteStride,
                after.binary.subarray(byteOffset, byteOffset + byteLength), mode);
            assert(decoded.subarray(0, source.length).equals(source), `Diferença no buffer ${index}`);
            assert(decoded.subarray(source.length).every(value => value === 0));
        } else {
            const offset = packedView.byteOffset;
            const content = after.binary.subarray(offset, offset + packedView.byteLength);
            if (content.equals(source)) continue;
            assert(rawJSON.images.some(image => image.bufferView === index && image.mimeType === 'image/png'),
                `Diferença no buffer ${index}`);
            const oldPNG = readPNG(source), newPNG = readPNG(content);
            assert(newPNG.scanlines.equals(oldPNG.scanlines));
            assert(newPNG.trailing.equals(oldPNG.trailing));
            const metadata = png => png.chunks.filter(chunk => chunk.type !== 'IDAT').map(chunk => chunk.raw);
            assert.deepEqual(metadata(newPNG), metadata(oldPNG));
        }
    }
}

async function main() {
    await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready]);
    const assets = path.resolve(__dirname, '../assets');
    const vehicles = path.join(assets, 'vehicles');
    const output = path.resolve(process.argv[2] ?? path.join(vehicles, 'packed'));
    const names = (await fs.readdir(vehicles)).filter(name => name.endsWith('.glb')).sort();
    const inputs = names.map(name => path.join(vehicles, name));
    inputs.push(path.join(assets, 'barco de pesca.glb'));
    await fs.mkdir(output, { recursive: true });
    const report = [];
    for (const filename of inputs) {
        const name = path.basename(filename);
        const original = await fs.readFile(filename);
        const packed = pack(original);
        verify(original, packed);
        const gzipOriginal = gzipSync(original).length, gzipPacked = gzipSync(packed).length;
        assert(packed.length < original.length && gzipPacked < gzipOriginal, `Sem economia: ${name}`);
        await fs.writeFile(path.join(output, name), packed);
        report.push({ name, original: original.length, packed: packed.length, gzipOriginal, gzipPacked });
    }
    process.stdout.write(JSON.stringify(report, null, 2) + '\n');
}

main().catch(error => {
    console.error(error);
    process.exitCode = 1;
});
