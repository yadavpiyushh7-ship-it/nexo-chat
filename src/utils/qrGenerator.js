// Zero-dependency ISO/IEC 18004 Byte-Mode QR Code Encoder (Level H, Versions 1-15)
// Pure ES Module — High error correction (30%) for instant scanning even with center NexoLogo badge.

const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);
(() => {
  let x = 1;
  for (let i = 0; i < 255; i++) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) {
    GF_EXP[i] = GF_EXP[i - 255];
  }
})();

function gfMul(a, b) {
  if (a === 0 || b === 0) return 0;
  return GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

function rsGeneratorPoly(ecCount) {
  let poly = [1];
  for (let i = 0; i < ecCount; i++) {
    const factor = [1, GF_EXP[i]];
    const next = new Array(poly.length + 1).fill(0);
    for (let j = 0; j < poly.length; j++) {
      for (let k = 0; k < factor.length; k++) {
        next[j + k] ^= gfMul(poly[j], factor[k]);
      }
    }
    poly = next;
  }
  return poly;
}

function rsComputeEc(dataBytes, ecCount) {
  const gen = rsGeneratorPoly(ecCount);
  const res = new Uint8Array(dataBytes.length + ecCount);
  res.set(dataBytes, 0);
  for (let i = 0; i < dataBytes.length; i++) {
    const coef = res[i];
    if (coef !== 0) {
      for (let j = 0; j < gen.length; j++) {
        res[i + j] ^= gfMul(gen[j], coef);
      }
    }
  }
  return res.slice(dataBytes.length);
}

// ISO 18004 EC Level H parameters for Versions 1-15:
// [version, dataCodewords, ecPerBlock, g1Blocks, g1Data, g2Blocks, g2Data]
const VERSION_TABLE_H = [
  null,
  [1, 9, 17, 1, 9, 0, 0],
  [2, 16, 28, 1, 16, 0, 0],
  [3, 26, 22, 2, 13, 0, 0],
  [4, 36, 16, 4, 9, 0, 0],
  [5, 46, 22, 2, 11, 2, 12],
  [6, 60, 28, 4, 15, 0, 0],
  [7, 66, 26, 4, 13, 1, 14],
  [8, 86, 26, 4, 14, 2, 15],
  [9, 100, 24, 4, 12, 4, 13],
  [10, 122, 28, 6, 15, 2, 16],
  [11, 140, 24, 3, 12, 8, 13],
  [12, 158, 28, 7, 14, 4, 15],
  [13, 180, 22, 12, 11, 4, 12],
  [14, 197, 24, 11, 12, 5, 13],
  [15, 223, 24, 11, 12, 7, 13],
];

const ALIGNMENT_CENTERS = [
  [],
  [],
  [6, 18],
  [6, 22],
  [6, 26],
  [6, 30],
  [6, 34],
  [6, 22, 38],
  [6, 24, 42],
  [6, 26, 46],
  [6, 28, 50],
  [6, 30, 54],
  [6, 32, 58],
  [6, 34, 62],
  [6, 26, 46, 66],
  [6, 26, 48, 70],
];

function getUtf8Bytes(str) {
  if (typeof TextEncoder !== 'undefined') {
    return new TextEncoder().encode(String(str || ''));
  }
  const encoded = unescape(encodeURIComponent(String(str || '')));
  const out = new Uint8Array(encoded.length);
  for (let i = 0; i < encoded.length; i++) out[i] = encoded.charCodeAt(i);
  return out;
}

function selectVersion(byteLen) {
  for (let v = 1; v < VERSION_TABLE_H.length; v++) {
    const dataCapBits = VERSION_TABLE_H[v][1] * 8;
    const countBits = v <= 9 ? 8 : 16;
    const neededBits = 4 + countBits + byteLen * 8;
    if (neededBits <= dataCapBits) return v;
  }
  return 15;
}

function buildCodewords(bytes, version) {
  const [, totalData, ecPerBlock, g1Count, g1Data, g2Count, g2Data] = VERSION_TABLE_H[version];
  const bits = [];
  const pushBits = (val, len) => {
    for (let i = len - 1; i >= 0; i--) bits.push((val >>> i) & 1);
  };

  const countBits = version <= 9 ? 8 : 16;
  const maxBytes = Math.min(bytes.length, Math.floor((totalData * 8 - 4 - countBits) / 8));

  pushBits(0b0100, 4); // Byte mode
  pushBits(maxBytes, countBits);
  for (let i = 0; i < maxBytes; i++) pushBits(bytes[i], 8);

  const maxBits = totalData * 8;
  const terminatorLen = Math.min(4, maxBits - bits.length);
  for (let i = 0; i < terminatorLen; i++) bits.push(0);
  while (bits.length % 8 !== 0) bits.push(0);

  const dataCodewords = new Uint8Array(totalData);
  for (let i = 0; i < bits.length / 8; i++) {
    let b = 0;
    for (let k = 0; k < 8; k++) b = (b << 1) | bits[i * 8 + k];
    dataCodewords[i] = b;
  }

  let padToggle = 0;
  for (let i = bits.length / 8; i < totalData; i++) {
    dataCodewords[i] = padToggle === 0 ? 0xec : 0x11;
    padToggle ^= 1;
  }

  const dataBlocks = [];
  const ecBlocks = [];
  let offset = 0;
  for (let i = 0; i < g1Count; i++) {
    const blk = dataCodewords.slice(offset, offset + g1Data);
    dataBlocks.push(blk);
    ecBlocks.push(rsComputeEc(blk, ecPerBlock));
    offset += g1Data;
  }
  for (let i = 0; i < g2Count; i++) {
    const blk = dataCodewords.slice(offset, offset + g2Data);
    dataBlocks.push(blk);
    ecBlocks.push(rsComputeEc(blk, ecPerBlock));
    offset += g2Data;
  }

  const interleaved = [];
  const maxDataLen = Math.max(g1Data, g2Data);
  for (let i = 0; i < maxDataLen; i++) {
    for (const blk of dataBlocks) {
      if (i < blk.length) interleaved.push(blk[i]);
    }
  }
  for (let i = 0; i < ecPerBlock; i++) {
    for (const ecBlk of ecBlocks) {
      interleaved.push(ecBlk[i]);
    }
  }
  return interleaved;
}

function getBchDigit(data) {
  let digit = 0;
  while (data !== 0) {
    digit++;
    data >>>= 1;
  }
  return digit;
}

function getFormatBits(maskId) {
  // EC level H indicator is 0b10
  const data = (0b10 << 3) | maskId;
  let d = data << 10;
  const g15 = 0b10100110111;
  while (getBchDigit(d) - getBchDigit(g15) >= 0) {
    d ^= g15 << (getBchDigit(d) - getBchDigit(g15));
  }
  return ((data << 10) | d) ^ 0b101010000010010;
}

function getVersionBits(version) {
  let d = version << 12;
  const g18 = 0b1111100100101;
  while (getBchDigit(d) - getBchDigit(g18) >= 0) {
    d ^= g18 << (getBchDigit(d) - getBchDigit(g18));
  }
  return (version << 12) | d;
}

function createTemplateMatrix(version) {
  const size = version * 4 + 17;
  const modules = Array.from({ length: size }, () => Array(size).fill(null));
  const reserved = Array.from({ length: size }, () => Array(size).fill(false));

  const setFixed = (r, c, dark) => {
    if (r >= 0 && r < size && c >= 0 && c < size) {
      modules[r][c] = dark;
      reserved[r][c] = true;
    }
  };

  const placeFinder = (top, left) => {
    for (let r = -1; r <= 7; r++) {
      for (let c = -1; c <= 7; c++) {
        const rr = top + r;
        const cc = left + c;
        if (rr < 0 || rr >= size || cc < 0 || cc >= size) continue;
        const inBox = r >= 0 && r <= 6 && c >= 0 && c <= 6;
        const dark =
          inBox &&
          (r === 0 ||
            r === 6 ||
            c === 0 ||
            c === 6 ||
            (r >= 2 && r <= 4 && c >= 2 && c <= 4));
        setFixed(rr, cc, dark);
      }
    }
  };

  placeFinder(0, 0);
  placeFinder(size - 7, 0);
  placeFinder(0, size - 7);

  for (let i = 8; i < size - 8; i++) {
    setFixed(6, i, i % 2 === 0);
    setFixed(i, 6, i % 2 === 0);
  }

  // Skip only the 3 corners overlapping finder patterns; middle timing-row/col alignment centers MUST be placed
  const centers = ALIGNMENT_CENTERS[version] || [];
  const lastCenter = centers[centers.length - 1];
  for (const cr of centers) {
    for (const cc of centers) {
      const overlapsFinder =
        (cr === centers[0] && cc === centers[0]) ||
        (cr === centers[0] && cc === lastCenter) ||
        (cr === lastCenter && cc === centers[0]);
      if (overlapsFinder) continue;
      for (let r = -2; r <= 2; r++) {
        for (let c = -2; c <= 2; c++) {
          const dark = Math.abs(r) === 2 || Math.abs(c) === 2 || (r === 0 && c === 0);
          setFixed(cr + r, cc + c, dark);
        }
      }
    }
  }

  setFixed(version * 4 + 9, 8, true);

  for (let i = 0; i < 9; i++) {
    if (i !== 6) {
      reserved[8][i] = true;
      reserved[i][8] = true;
    }
  }
  for (let i = size - 8; i < size; i++) {
    reserved[8][i] = true;
    reserved[i][8] = true;
  }

  if (version >= 7) {
    const vBits = getVersionBits(version);
    for (let i = 0; i < 18; i++) {
      const dark = ((vBits >>> i) & 1) === 1;
      const a = Math.floor(i / 3);
      const b = (i % 3) + size - 11;
      setFixed(a, b, dark);
      setFixed(b, a, dark);
    }
  }

  return { size, modules, reserved };
}

function maskCondition(maskId, r, c) {
  switch (maskId) {
    case 0: return (r + c) % 2 === 0;
    case 1: return r % 2 === 0;
    case 2: return c % 3 === 0;
    case 3: return (r + c) % 3 === 0;
    case 4: return (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0;
    case 5: return ((r * c) % 2) + ((r * c) % 3) === 0;
    case 6: return (((r * c) % 2) + ((r * c) % 3)) % 2 === 0;
    case 7: return (((r + c) % 2) + ((r * c) % 3)) % 2 === 0;
    default: return false;
  }
}

function applyMaskAndFormat(version, codewords, maskId) {
  const { size, modules, reserved } = createTemplateMatrix(version);
  let dir = -1;
  let row = size - 1;
  let bitIdx = 0;
  const totalBits = codewords.length * 8;

  for (let col = size - 1; col > 0; col -= 2) {
    if (col === 6) col--;
    while (true) {
      for (let dc = 0; dc < 2; dc++) {
        const c = col - dc;
        if (!reserved[row][c]) {
          let dark = false;
          if (bitIdx < totalBits) {
            const byte = codewords[Math.floor(bitIdx / 8)];
            dark = ((byte >>> (7 - (bitIdx % 8))) & 1) === 1;
          }
          if (maskCondition(maskId, row, c)) dark = !dark;
          modules[row][c] = dark;
          bitIdx++;
        }
      }
      row += dir;
      if (row < 0 || row >= size) {
        row -= dir;
        dir = -dir;
        break;
      }
    }
  }

  const fBits = getFormatBits(maskId);
  for (let i = 0; i < 15; i++) {
    const dark = ((fBits >>> i) & 1) === 1;
    if (i < 6) modules[i][8] = dark;
    else if (i < 8) modules[i + 1][8] = dark;
    else modules[size - 15 + i][8] = dark;

    if (i < 8) modules[8][size - i - 1] = dark;
    else if (i < 9) modules[8][15 - i] = dark;
    else modules[8][15 - i - 1] = dark;
  }

  return { size, modules };
}

function scorePenalty(modules, size) {
  let penalty = 0;
  for (let r = 0; r < size; r++) {
    let runColor = modules[r][0];
    let runLen = 1;
    for (let c = 1; c < size; c++) {
      if (modules[r][c] === runColor) {
        runLen++;
      } else {
        if (runLen >= 5) penalty += 3 + (runLen - 5);
        runColor = modules[r][c];
        runLen = 1;
      }
    }
    if (runLen >= 5) penalty += 3 + (runLen - 5);
  }
  for (let c = 0; c < size; c++) {
    let runColor = modules[0][c];
    let runLen = 1;
    for (let r = 1; r < size; r++) {
      if (modules[r][c] === runColor) {
        runLen++;
      } else {
        if (runLen >= 5) penalty += 3 + (runLen - 5);
        runColor = modules[r][c];
        runLen = 1;
      }
    }
    if (runLen >= 5) penalty += 3 + (runLen - 5);
  }
  for (let r = 0; r < size - 1; r++) {
    for (let c = 0; c < size - 1; c++) {
      const m = modules[r][c];
      if (m === modules[r][c + 1] && m === modules[r + 1][c] && m === modules[r + 1][c + 1]) {
        penalty += 3;
      }
    }
  }
  return penalty;
}

export function encodeQrMatrix(text) {
  const bytes = getUtf8Bytes(text);
  const version = selectVersion(bytes.length);
  const codewords = buildCodewords(bytes, version);

  let bestMatrix = null;
  let lowestScore = Infinity;
  for (let mask = 0; mask < 8; mask++) {
    const candidate = applyMaskAndFormat(version, codewords, mask);
    const sc = scorePenalty(candidate.modules, candidate.size);
    if (sc < lowestScore) {
      lowestScore = sc;
      bestMatrix = candidate;
    }
  }
  return bestMatrix;
}

export function generateQrSvgDataUrl(text, options = {}) {
  const width = options.width || 220;
  const dark = options.darkColor || '#111B21';
  const light = options.lightColor || '#FFFFFF';
  const quiet = options.quietZone ?? 2;
  const { size, modules } = encodeQrMatrix(text);
  const total = size + quiet * 2;

  let pathD = '';
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (modules[r][c]) {
        pathD += `M${c + quiet},${r + quiet}h1v1h-1z`;
      }
    }
  }

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${width}" viewBox="0 0 ${total} ${total}" shape-rendering="crispEdges"><rect width="${total}" height="${total}" fill="${light}"/><path d="${pathD}" fill="${dark}"/></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export function generateQrDataUrl(text, options = {}) {
  const width = options.width || 220;
  const dark = options.darkColor || '#111B21';
  const light = options.lightColor || '#FFFFFF';
  const quiet = options.quietZone ?? 2;

  try {
    if (typeof document === 'undefined') {
      return generateQrSvgDataUrl(text, options);
    }
    const { size, modules } = encodeQrMatrix(text);
    const total = size + quiet * 2;
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = width;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return generateQrSvgDataUrl(text, options);
    }

    ctx.fillStyle = light;
    ctx.fillRect(0, 0, width, width);

    const cell = width / total;
    ctx.fillStyle = dark;
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (modules[r][c]) {
          const x = Math.floor((c + quiet) * cell);
          const y = Math.floor((r + quiet) * cell);
          const w = Math.ceil((c + quiet + 1) * cell) - x;
          const h = Math.ceil((r + quiet + 1) * cell) - y;
          ctx.fillRect(x, y, w, h);
        }
      }
    }

    return canvas.toDataURL('image/png');
  } catch {
    return generateQrSvgDataUrl(text, options);
  }
}
