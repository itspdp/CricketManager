const GF_EXP = new Uint8Array(512), GF_LOG = new Uint8Array(256);
(() => {
  let x = 1;
  for (let i = 0; i < 255; i++) { GF_EXP[i] = x; GF_LOG[x] = i; x <<= 1; if (x & 0x100) x ^= 0x11d; }
  for (let i = 255; i < 512; i++) GF_EXP[i] = GF_EXP[i - 255];
})();
function gfMul(a, b) { return a === 0 || b === 0 ? 0 : GF_EXP[GF_LOG[a] + GF_LOG[b]]; }
function rsGen(deg) {
  let poly = [1];
  for (let i = 0; i < deg; i++) {
    const next = new Array(poly.length + 1).fill(0);
    for (let j = 0; j < poly.length; j++) { next[j] ^= poly[j]; next[j + 1] ^= gfMul(poly[j], GF_EXP[i]); }
    poly = next;
  }
  return poly;
}
function rsEncode(data, ecCount) {
  const gen = rsGen(ecCount), res = new Uint8Array(data.length + ecCount); res.set(data);
  for (let i = 0; i < data.length; i++) {
    const f = res[i];
    if (f !== 0) for (let j = 0; j < gen.length; j++) res[i + j] ^= gfMul(gen[j], f);
  }
  return Array.from(res.slice(data.length));
}
const QR_SPECS_L = [
  null,
  { ver: 1, data: 19, ec: 7, blocks: 1, align: [] }, { ver: 2, data: 34, ec: 10, blocks: 1, align: [6, 18] },
  { ver: 3, data: 55, ec: 15, blocks: 1, align: [6, 22] }, { ver: 4, data: 80, ec: 20, blocks: 1, align: [6, 26] },
  { ver: 5, data: 108, ec: 26, blocks: 1, align: [6, 30] }, { ver: 6, data: 136, ec: 18, blocks: 2, align: [6, 34] },
  { ver: 7, data: 156, ec: 20, blocks: 2, align: [6, 22, 38] }, { ver: 8, data: 194, ec: 24, blocks: 2, align: [6, 24, 42] },
  { ver: 9, data: 232, ec: 30, blocks: 2, align: [6, 26, 46] }, { ver: 10, data: 274, ec: 18, blocks: 4, align: [6, 28, 50] },
];
const FORMAT_MASK0_L = 0x77c4;

export function generateQrMatrix(text) {
  const bytes = Array.from(new TextEncoder().encode(text));
  let spec = QR_SPECS_L[10];
  for (let v = 1; v < QR_SPECS_L.length; v++) {
    if (4 + (v <= 9 ? 8 : 16) + bytes.length * 8 <= QR_SPECS_L[v].data * 8) { spec = QR_SPECS_L[v]; break; }
  }
  const bits = [], pushBits = (val, len) => { for (let i = len - 1; i >= 0; i--) bits.push((val >> i) & 1); };
  pushBits(0b0100, 4); pushBits(bytes.length, spec.ver <= 9 ? 8 : 16);
  for (const b of bytes) pushBits(b, 8);
  const maxBits = spec.data * 8;
  for (let i = 0; i < 4 && bits.length < maxBits; i++) bits.push(0);
  while (bits.length % 8 !== 0) bits.push(0);
  let padIdx = 0;
  while (bits.length < maxBits) { pushBits(padIdx % 2 === 0 ? 0xec : 0x11, 8); padIdx += 1; }
  const codewords = [];
  for (let i = 0; i < bits.length; i += 8) { let v = 0; for (let j = 0; j < 8; j++) v = (v << 1) | bits[i + j]; codewords.push(v); }

  const blockSize = Math.floor(spec.data / spec.blocks), extraBlocks = spec.data % spec.blocks;
  const dataBlocks = [], ecBlocks = []; let offset = 0;
  for (let b = 0; b < spec.blocks; b++) {
    const len = blockSize + (b >= spec.blocks - extraBlocks ? 1 : 0);
    const slice = codewords.slice(offset, offset + len); offset += len;
    dataBlocks.push(slice); ecBlocks.push(rsEncode(slice, spec.ec));
  }
  const finalCodewords = [], maxDataLen = Math.max(...dataBlocks.map((b) => b.length));
  for (let i = 0; i < maxDataLen; i++) for (const blk of dataBlocks) if (i < blk.length) finalCodewords.push(blk[i]);
  for (let i = 0; i < spec.ec; i++) for (const blk of ecBlocks) if (i < blk.length) finalCodewords.push(blk[i]);

  const size = spec.ver * 4 + 17;
  const mat = Array.from({ length: size }, () => new Array(size).fill(null));
  const reserved = Array.from({ length: size }, () => new Array(size).fill(false));
  const setFixed = (r, c, val) => { if (r >= 0 && r < size && c >= 0 && c < size) { mat[r][c] = val ? 1 : 0; reserved[r][c] = true; } };
  const drawFinder = (r0, c0) => {
    for (let dr = -1; dr <= 7; dr++) for (let dc = -1; dc <= 7; dc++) {
      const inOuter = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
      const border = dr === 0 || dr === 6 || dc === 0 || dc === 6;
      const inner = dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4;
      setFixed(r0 + dr, c0 + dc, inOuter && (border || inner));
    }
  };
  drawFinder(0, 0); drawFinder(0, size - 7); drawFinder(size - 7, 0);
  for (let i = 8; i < size - 8; i++) { setFixed(6, i, i % 2 === 0); setFixed(i, 6, i % 2 === 0); }
  for (const r of spec.align) for (const c of spec.align) {
    if (reserved[r][c]) continue;
    for (let dr = -2; dr <= 2; dr++) for (let dc = -2; dc <= 2; dc++) setFixed(r + dr, c + dc, Math.max(Math.abs(dr), Math.abs(dc)) !== 1);
  }
  for (let i = 0; i <= 8; i++) { if (!reserved[8][i]) setFixed(8, i, 0); if (!reserved[i][8]) setFixed(i, 8, 0); }
  for (let i = 0; i < 8; i++) { setFixed(8, size - 1 - i, 0); setFixed(size - 1 - i, 8, 0); }
  setFixed(size - 8, 8, 1);
  if (spec.ver >= 7) {
    const verBits = [0, 0, 0, 0, 0, 0, 0, 0x07c94, 0x085bc, 0x09a99, 0x0a4d3][spec.ver];
    for (let i = 0; i < 18; i++) { const bit = (verBits >> i) & 1; const a = Math.floor(i / 3), b = size - 11 + (i % 3); setFixed(a, b, bit); setFixed(b, a, bit); }
  }
  let bitIdx = 0, upward = true; const totalDataBits = finalCodewords.length * 8;
  for (let col = size - 1; col > 0; col -= 2) {
    if (col === 6) col -= 1;
    for (let i = 0; i < size; i++) {
      const r = upward ? size - 1 - i : i;
      for (let dc = 0; dc < 2; dc++) {
        const c = col - dc; if (reserved[r][c]) continue;
        let bit = 0;
        if (bitIdx < totalDataBits) { bit = (finalCodewords[bitIdx >> 3] >> (7 - (bitIdx & 7))) & 1; bitIdx += 1; }
        if ((r + c) % 2 === 0) bit ^= 1;
        mat[r][c] = bit;
      }
    }
    upward = !upward;
  }
  const fmtBit = (i) => (FORMAT_MASK0_L >> i) & 1;
  const coords1 = [[8,0],[8,1],[8,2],[8,3],[8,4],[8,5],[8,7],[8,8],[7,8],[5,8],[4,8],[3,8],[2,8],[1,8],[0,8]];
  for (let i = 0; i < 15; i++) mat[coords1[i][0]][coords1[i][1]] = fmtBit(14 - i);
  for (let i = 0; i < 7; i++) mat[size - 1 - i][8] = fmtBit(14 - i);
  for (let i = 0; i < 8; i++) mat[8][size - 8 + i] = fmtBit(7 - i);
  return mat;
}

export function renderQrToCanvas(canvas, text, sizePx = 220) {
  const mat = generateQrMatrix(text), n = mat.length, quiet = 4, total = n + quiet * 2;
  const scale = Math.max(2, Math.floor(sizePx / total));
  canvas.width = total * scale; canvas.height = total * scale;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#FFFFFF'; ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#0F172A';
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (mat[r][c]) ctx.fillRect((c + quiet) * scale, (r + quiet) * scale, scale, scale);
}
