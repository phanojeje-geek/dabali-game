// Remplace la texture JPEG embarquée dans un .glb déjà texturé (sans toucher aux sommets/normales/UV)
import fs from 'node:fs';

const [,, glbPath, newJpgPath] = process.argv;
const raw = fs.readFileSync(glbPath);
const jl = raw.readUInt32LE(12);
const gltf = JSON.parse(raw.subarray(20, 20 + jl).toString('utf8'));
const binStart = 20 + jl + 8;

const imgBvIdx = gltf.images[0].bufferView;
const imgBv = gltf.bufferViews[imgBvIdx];
const beforeImg = raw.subarray(binStart, binStart + imgBv.byteOffset);
const newImg = fs.readFileSync(newJpgPath);
const pad4 = (b) => (b.length % 4 === 0 ? b : Buffer.concat([b, Buffer.alloc(4 - (b.length % 4))]));
const newBin = Buffer.concat([beforeImg, pad4(newImg)]);

gltf.bufferViews[imgBvIdx].byteLength = newImg.length;
gltf.buffers[0].byteLength = newBin.length;

let jsonBuf = Buffer.from(JSON.stringify(gltf), 'utf8');
if (jsonBuf.length % 4 !== 0) jsonBuf = Buffer.concat([jsonBuf, Buffer.alloc(4 - (jsonBuf.length % 4), 0x20)]);

const total = 12 + 8 + jsonBuf.length + 8 + newBin.length;
const hdr = Buffer.alloc(12);
hdr.writeUInt32LE(0x46546C67, 0); hdr.writeUInt32LE(2, 4); hdr.writeUInt32LE(total, 8);
const jHdr = Buffer.alloc(8); jHdr.writeUInt32LE(jsonBuf.length, 0); jHdr.writeUInt32LE(0x4E4F534A, 4);
const bHdr = Buffer.alloc(8); bHdr.writeUInt32LE(newBin.length, 0); bHdr.writeUInt32LE(0x004E4942, 4);

fs.writeFileSync(glbPath, Buffer.concat([hdr, jHdr, jsonBuf, bHdr, newBin]));
console.log(`✅ Edge-bleed embedded: ${glbPath} (${(total / 1024).toFixed(1)} Ko)`);
