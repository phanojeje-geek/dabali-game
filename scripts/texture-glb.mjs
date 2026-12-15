// Script réutilisable : projette un atlas couleur Face/Dos sur un .glb brut (sans textures)
// et génère un .glb glTF 2.0 complet avec NORMAL, TEXCOORD_0 et texture PBR embarquée !
// Usage : node scripts/texture-glb.mjs <input.glb> <atlas.jpg> <output.glb>
import fs from 'node:fs';

const [,, inGlbPath, atlasPath, outGlbPath] = process.argv;
if (!inGlbPath || !atlasPath || !outGlbPath) {
    console.error('Usage: node scripts/texture-glb.mjs <input.glb> <atlas.jpg> <output.glb>');
    process.exit(1);
}

const rawBuf = fs.readFileSync(inGlbPath);
const jsonLen = rawBuf.readUInt32LE(12);
const gltf = JSON.parse(rawBuf.subarray(20, 20 + jsonLen).toString('utf8'));
const binStart = 20 + jsonLen + 8;

const prim = gltf.meshes[0].primitives[0];
const posAcc = gltf.accessors[prim.attributes.POSITION];
const posBv = gltf.bufferViews[posAcc.bufferView];
const posOff = binStart + (posBv.byteOffset || 0) + (posAcc.byteOffset || 0);

const vCount = posAcc.count;
const origPos = new Float32Array(vCount * 3);
let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity, minZ = Infinity, maxZ = -Infinity;
for (let i = 0; i < vCount; i++) {
    const x = rawBuf.readFloatLE(posOff + i * 12);
    const y = rawBuf.readFloatLE(posOff + i * 12 + 4);
    const z = rawBuf.readFloatLE(posOff + i * 12 + 8);
    origPos[i * 3] = x;
    origPos[i * 3 + 1] = y;
    origPos[i * 3 + 2] = z;
    if (x < minX) minX = x; if (x > maxX) maxX = x;
    if (y < minY) minY = y; if (y > maxY) maxY = y;
    if (z < minZ) minZ = z; if (z > maxZ) maxZ = z;
}

// Lire les indices de triangles
const idxAcc = gltf.accessors[prim.indices];
const idxBv = gltf.bufferViews[idxAcc.bufferView];
const idxOff = binStart + (idxBv.byteOffset || 0) + (idxAcc.byteOffset || 0);
const idxCount = idxAcc.count;
const indices = new Uint32Array(idxCount);
for (let i = 0; i < idxCount; i++) {
    if (idxAcc.componentType === 5123) indices[i] = rawBuf.readUInt16LE(idxOff + i * 2);
    else indices[i] = rawBuf.readUInt32LE(idxOff + i * 4);
}

// Calculer les normales lisses par sommet
const smoothNorm = new Float32Array(vCount * 3);
for (let t = 0; t < idxCount; t += 3) {
    const i0 = indices[t], i1 = indices[t + 1], i2 = indices[t + 2];
    const ax = origPos[i0 * 3], ay = origPos[i0 * 3 + 1], az = origPos[i0 * 3 + 2];
    const bx = origPos[i1 * 3] - ax, by = origPos[i1 * 3 + 1] - ay, bz = origPos[i1 * 3 + 2] - az;
    const cx = origPos[i2 * 3] - ax, cy = origPos[i2 * 3 + 1] - ay, cz = origPos[i2 * 3 + 2] - az;
    const nx = by * cz - bz * cy;
    const ny = bz * cx - bx * cz;
    const nz = bx * cy - by * cx;
    for (const vi of [i0, i1, i2]) {
        smoothNorm[vi * 3] += nx;
        smoothNorm[vi * 3 + 1] += ny;
        smoothNorm[vi * 3 + 2] += nz;
    }
}
for (let i = 0; i < vCount; i++) {
    const nx = smoothNorm[i * 3], ny = smoothNorm[i * 3 + 1], nz = smoothNorm[i * 3 + 2];
    const len = Math.hypot(nx, ny, nz) || 1;
    smoothNorm[i * 3] = nx / len;
    smoothNorm[i * 3 + 1] = ny / len;
    smoothNorm[i * 3 + 2] = nz / len;
}

// Construire un maillage propre avec UV Face (0..0.5) / Dos (0.5..1.0) sans couture cassée
const spanX = Math.max(0.001, maxX - minX);
const spanY = Math.max(0.001, maxY - minY);
const vertMap = new Map();
const outPos = [];
const outNorm = [];
const outUv = [];
const outIdx = [];

function getOrAddVert(vi, isBack) {
    const key = (vi << 1) | (isBack ? 1 : 0);
    const found = vertMap.get(key);
    if (found !== undefined) return found;

    const newIdx = outPos.length / 3;
    vertMap.set(key, newIdx);

    const x = origPos[vi * 3], y = origPos[vi * 3 + 1], z = origPos[vi * 3 + 2];
    outPos.push(x, y, z);
    outNorm.push(smoothNorm[vi * 3], smoothNorm[vi * 3 + 1], smoothNorm[vi * 3 + 2]);

    const uNorm = Math.max(0.005, Math.min(0.995, (x - minX) / spanX));
    const vNorm = Math.max(0.005, Math.min(0.995, 1.0 - (y - minY) / spanY));
    // Moitié gauche (0..0.5) = Face, Moitié droite (0.5..1.0) = Dos
    const u = isBack ? (0.5 + uNorm * 0.495) : (uNorm * 0.495);
    outUv.push(u, vNorm);
    return newIdx;
}

for (let t = 0; t < idxCount; t += 3) {
    const i0 = indices[t], i1 = indices[t + 1], i2 = indices[t + 2];
    const avgNz = (smoothNorm[i0 * 3 + 2] + smoothNorm[i1 * 3 + 2] + smoothNorm[i2 * 3 + 2]) / 3;
    const isBack = avgNz < -0.08;
    outIdx.push(getOrAddVert(i0, isBack), getOrAddVert(i1, isBack), getOrAddVert(i2, isBack));
}

const posBuf = Buffer.from(new Float32Array(outPos).buffer);
const normBuf = Buffer.from(new Float32Array(outNorm).buffer);
const uvBuf = Buffer.from(new Float32Array(outUv).buffer);
const idxBuf = Buffer.from(new Uint32Array(outIdx).buffer);
const imgBuf = fs.readFileSync(atlasPath);

function pad4(buf) {
    const rem = buf.length % 4;
    return rem === 0 ? buf : Buffer.concat([buf, Buffer.alloc(4 - rem)]);
}

const chunks = [pad4(posBuf), pad4(normBuf), pad4(uvBuf), pad4(idxBuf), pad4(imgBuf)];
const offsets = [];
let cursor = 0;
for (const c of chunks) {
    offsets.push(cursor);
    cursor += c.length;
}
const binChunk = Buffer.concat(chunks);
const finalVertCount = outPos.length / 3;

const outGltf = {
    asset: { version: '2.0', generator: 'Dabali-Game-GLB-Texturer' },
    scene: 0,
    scenes: [{ nodes: [0] }],
    nodes: [{ name: 'DabaliCharacter', mesh: 0 }],
    meshes: [{
        name: 'CharacterMesh',
        primitives: [{
            attributes: { POSITION: 0, NORMAL: 1, TEXCOORD_0: 2 },
            indices: 3,
            material: 0
        }]
    }],
    materials: [{
        name: 'CharacterMat',
        pbrMetallicRoughness: {
            baseColorTexture: { index: 0 },
            metallicFactor: 0.04,
            roughnessFactor: 0.68
        }
    }],
    textures: [{ sampler: 0, source: 0 }],
    samplers: [{ magFilter: 9729, minFilter: 9987, wrapS: 33071, wrapT: 33071 }],
    images: [{ bufferView: 4, mimeType: 'image/jpeg' }],
    bufferViews: [
        { buffer: 0, byteOffset: offsets[0], byteLength: posBuf.length, target: 34962 },
        { buffer: 0, byteOffset: offsets[1], byteLength: normBuf.length, target: 34962 },
        { buffer: 0, byteOffset: offsets[2], byteLength: uvBuf.length, target: 34962 },
        { buffer: 0, byteOffset: offsets[3], byteLength: idxBuf.length, target: 34963 },
        { buffer: 0, byteOffset: offsets[4], byteLength: imgBuf.length }
    ],
    accessors: [
        { bufferView: 0, componentType: 5126, count: finalVertCount, type: 'VEC3', min: [minX, minY, minZ], max: [maxX, maxY, maxZ] },
        { bufferView: 1, componentType: 5126, count: finalVertCount, type: 'VEC3' },
        { bufferView: 2, componentType: 5126, count: finalVertCount, type: 'VEC2' },
        { bufferView: 3, componentType: 5125, count: outIdx.length, type: 'SCALAR' }
    ],
    buffers: [{ byteLength: binChunk.length }]
};

let jsonBuf = Buffer.from(JSON.stringify(outGltf), 'utf8');
if (jsonBuf.length % 4 !== 0) {
    jsonBuf = Buffer.concat([jsonBuf, Buffer.alloc(4 - (jsonBuf.length % 4), 0x20)]);
}

const totalLen = 12 + 8 + jsonBuf.length + 8 + binChunk.length;
const header = Buffer.alloc(12);
header.writeUInt32LE(0x46546C67, 0); // 'glTF'
header.writeUInt32LE(2, 4);
header.writeUInt32LE(totalLen, 8);

const jHdr = Buffer.alloc(8);
jHdr.writeUInt32LE(jsonBuf.length, 0);
jHdr.writeUInt32LE(0x4E4F534A, 4); // 'JSON'

const bHdr = Buffer.alloc(8);
bHdr.writeUInt32LE(binChunk.length, 0);
bHdr.writeUInt32LE(0x004E4942, 4); // 'BIN'

fs.writeFileSync(outGlbPath, Buffer.concat([header, jHdr, jsonBuf, bHdr, binChunk]));
console.log(`✅ Textured GLB generated: ${outGlbPath} (${(totalLen / 1024).toFixed(1)} Ko, ${finalVertCount} verts, ${outIdx.length / 3} tris)`);
