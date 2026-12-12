/**
 * Renders the 8 vector seal SVGs in public/seals/ into 2048x2048 lossless transparent PNGs
 * inside lib/certificates/seal-assets/ using local headless Chromium (Edge/Chrome).
 *
 * Usage:
 *   node scripts/render_seal_pngs.mjs
 *
 * Requires no external npm packages. Re-run whenever any SVG in public/seals/ changes.
 */
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import zlib from 'node:zlib';
import { execFileSync } from 'node:child_process';

const ROOT_DIR = process.cwd();
const SVG_DIR = path.join(ROOT_DIR, 'public', 'seals');
const OUT_DIR = path.join(ROOT_DIR, 'lib', 'certificates', 'seal-assets');
const TARGET_SIZE = 2048;

const SEAL_NAMES = [
  'seal-bronze',
  'seal-bronze-sample',
  'seal-silver',
  'seal-silver-sample',
  'seal-gold',
  'seal-gold-sample',
  'seal-internship',
  'seal-internship-sample',
  'seal-webinar',
  'seal-webinar-sample',
];

function findBrowserBinary() {
  const candidates = process.platform === 'win32'
    ? [
        'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
        'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
        'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
        'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
      ]
    : process.platform === 'darwin'
      ? [
          '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
          '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
        ]
      : [
          '/usr/bin/google-chrome',
          '/usr/bin/chromium',
          '/usr/bin/chromium-browser',
          '/usr/bin/microsoft-edge',
        ];

  for (const bin of candidates) {
    if (fs.existsSync(bin)) return bin;
  }
  throw new Error('Could not locate Chrome or Edge executable for SVG -> PNG rendering.');
}

/**
 * Minimal PNG RGBA decoder + lossless re-encoder (level-9 zlib + Paeth filter + drops ancillary chunks)
 * so each 2048x2048 transparent PNG is compact while staying 100% lossless and 8-bit RGBA.
 */
function paethPredictor(a, b, c) {
  const p = a + b - c;
  const pa = Math.abs(p - a);
  const pb = Math.abs(p - b);
  const pc = Math.abs(p - c);
  if (pa <= pb && pa <= pc) return a;
  if (pb <= pc) return b;
  return c;
}

function readPngMetadataAndRgba(buffer) {
  const PNG_SIG = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  if (!buffer.subarray(0, 8).equals(PNG_SIG)) {
    throw new Error('Invalid PNG signature');
  }
  let offset = 8;
  let width = 0;
  let height = 0;
  let bitDepth = 0;
  let colorType = 0;
  const idatParts = [];

  while (offset < buffer.length) {
    const length = buffer.readUInt32BE(offset);
    const type = buffer.subarray(offset + 4, offset + 8).toString('ascii');
    const data = buffer.subarray(offset + 8, offset + 8 + length);
    offset += 12 + length;

    if (type === 'IHDR') {
      width = data.readUInt32BE(0);
      height = data.readUInt32BE(4);
      bitDepth = data[8];
      colorType = data[9];
    } else if (type === 'IDAT') {
      idatParts.push(data);
    } else if (type === 'IEND') {
      break;
    }
  }

  if (bitDepth !== 8 || colorType !== 6) {
    throw new Error(`Expected 8-bit RGBA PNG (got bitDepth=${bitDepth}, colorType=${colorType})`);
  }

  const raw = zlib.inflateSync(Buffer.concat(idatParts));
  const stride = width * 4;
  const rgba = Buffer.alloc(height * stride);

  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)];
    const rowIn = y * (stride + 1) + 1;
    const rowOut = y * stride;
    for (let x = 0; x < stride; x++) {
      const val = raw[rowIn + x];
      const left = x >= 4 ? rgba[rowOut + x - 4] : 0;
      const up = y > 0 ? rgba[rowOut - stride + x] : 0;
      const upLeft = y > 0 && x >= 4 ? rgba[rowOut - stride + x - 4] : 0;
      let recon = val;
      if (filter === 1) recon = (val + left) & 0xff;
      else if (filter === 2) recon = (val + up) & 0xff;
      else if (filter === 3) recon = (val + ((left + up) >> 1)) & 0xff;
      else if (filter === 4) recon = (val + paethPredictor(left, up, upLeft)) & 0xff;
      rgba[rowOut + x] = recon;
    }
  }

  return { width, height, rgba };
}

function makeCrc32Table() {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    }
    table[n] = c >>> 0;
  }
  return table;
}
const CRC_TABLE = makeCrc32Table();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function makePngChunk(type, data) {
  const typeBuf = Buffer.from(type, 'ascii');
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcInput = Buffer.concat([typeBuf, data]);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(crcInput), 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

function optimizeRgbaPngLossless(width, height, rgba) {
  const stride = width * 4;
  // Use adaptive per-row filter selection + max zlib compression for compact lossless PNGs
  const filtered = Buffer.alloc(height * (stride + 1));
  const candidates = [
    Buffer.alloc(stride),
    Buffer.alloc(stride),
    Buffer.alloc(stride),
    Buffer.alloc(stride),
    Buffer.alloc(stride),
  ];

  for (let y = 0; y < height; y++) {
    const rowIn = y * stride;
    const prevIn = (y - 1) * stride;
    const scores = [0, 0, 0, 0, 0];

    for (let x = 0; x < stride; x++) {
      const v = rgba[rowIn + x];
      const left = x >= 4 ? rgba[rowIn + x - 4] : 0;
      const up = y > 0 ? rgba[prevIn + x] : 0;
      const upLeft = y > 0 && x >= 4 ? rgba[prevIn + x - 4] : 0;

      const f0 = v;
      const f1 = (v - left) & 0xff;
      const f2 = (v - up) & 0xff;
      const f3 = (v - ((left + up) >> 1)) & 0xff;
      const f4 = (v - paethPredictor(left, up, upLeft)) & 0xff;

      candidates[0][x] = f0;
      candidates[1][x] = f1;
      candidates[2][x] = f2;
      candidates[3][x] = f3;
      candidates[4][x] = f4;

      scores[0] += f0 < 128 ? f0 : 256 - f0;
      scores[1] += f1 < 128 ? f1 : 256 - f1;
      scores[2] += f2 < 128 ? f2 : 256 - f2;
      scores[3] += f3 < 128 ? f3 : 256 - f3;
      scores[4] += f4 < 128 ? f4 : 256 - f4;
    }

    let bestFilter = 0;
    for (let f = 1; f < 5; f++) {
      if (scores[f] < scores[bestFilter]) bestFilter = f;
    }

    const outRow = y * (stride + 1);
    filtered[outRow] = bestFilter;
    candidates[bestFilter].copy(filtered, outRow + 1);
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const idat = zlib.deflateSync(filtered, { level: 9 });
  const PNG_SIG = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

  return Buffer.concat([
    PNG_SIG,
    makePngChunk('IHDR', ihdr),
    makePngChunk('IDAT', idat),
    makePngChunk('IEND', Buffer.alloc(0)),
  ]);
}

function inspectTransparencyAndEdgeMargins(width, height, rgba) {
  let transparentCorners = 0;
  const corners = [
    0,
    (width - 1) * 4,
    (height - 1) * width * 4,
    ((height - 1) * width + (width - 1)) * 4,
  ];
  for (const idx of corners) {
    if (rgba[idx + 3] === 0) transparentCorners += 1;
  }

  let nonZeroEdgePixels = 0;
  for (let x = 0; x < width; x++) {
    if (rgba[x * 4 + 3] > 2) nonZeroEdgePixels++;
    if (rgba[((height - 1) * width + x) * 4 + 3] > 2) nonZeroEdgePixels++;
  }
  for (let y = 0; y < height; y++) {
    if (rgba[(y * width) * 4 + 3] > 2) nonZeroEdgePixels++;
    if (rgba[(y * width + (width - 1)) * 4 + 3] > 2) nonZeroEdgePixels++;
  }

  return {
    hasTransparentBackground: transparentCorners === 4,
    edgeOpacityCount: nonZeroEdgePixels,
  };
}

function renderAll() {
  const browser = findBrowserBinary();
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'algomania-seals-'));
  const userDataDir = path.join(tmpDir, 'profile');
  fs.mkdirSync(userDataDir, { recursive: true });

  console.log(`Using headless Chromium: ${browser}`);

  try {
    for (const name of SEAL_NAMES) {
      const svgPath = path.join(SVG_DIR, `${name}.svg`);
      if (!fs.existsSync(svgPath)) {
        throw new Error(`Missing source SVG: ${svgPath}`);
      }

      let svgMarkup = fs.readFileSync(svgPath, 'utf8');
      // Symmetrically expand viewBox margin (-24 -24 448 448 -> keeps center at (200, 200) and 1:1 aspect ratio)
      // so the outer drop-shadow blur and ribbon tails never clip against any edge.
      svgMarkup = svgMarkup
        .replace(/viewBox="0 0 400 400"/, 'viewBox="-24 -24 448 448"')
        .replace(/width="400"\s+height="400"/, `width="${TARGET_SIZE}" height="${TARGET_SIZE}"`);

      const htmlPath = path.join(tmpDir, `${name}.html`);
      const rawPngPath = path.join(tmpDir, `${name}.raw.png`);
      const outPngPath = path.join(OUT_DIR, `${name}.png`);

      fs.writeFileSync(
        htmlPath,
        `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<style>
  html, body {
    margin: 0;
    padding: 0;
    width: ${TARGET_SIZE}px;
    height: ${TARGET_SIZE}px;
    background: transparent !important;
    overflow: hidden;
  }
  svg {
    display: block;
    width: ${TARGET_SIZE}px;
    height: ${TARGET_SIZE}px;
  }
</style>
</head>
<body>${svgMarkup}</body>
</html>`,
        'utf8'
      );

      execFileSync(
        browser,
        [
          '--headless=new',
          '--disable-gpu',
          '--hide-scrollbars',
          '--default-background-color=00000000',
          '--force-device-scale-factor=1',
          `--user-data-dir=${userDataDir}`,
          `--window-size=${TARGET_SIZE},${TARGET_SIZE}`,
          `--screenshot=${rawPngPath}`,
          `file:///${htmlPath.replace(/\\/g, '/')}`,
        ],
        { stdio: 'pipe' }
      );

      const rawBuffer = fs.readFileSync(rawPngPath);
      const { width, height, rgba } = readPngMetadataAndRgba(rawBuffer);
      const check = inspectTransparencyAndEdgeMargins(width, height, rgba);
      if (!check.hasTransparentBackground) {
        throw new Error(`${name}.png did not render with transparent corners (omitBackground check failed)`);
      }

      const optimized = optimizeRgbaPngLossless(width, height, rgba);
      fs.writeFileSync(outPngPath, optimized);

      const savedPct = Math.round(((rawBuffer.length - optimized.length) / rawBuffer.length) * 100);
      console.log(
        `✓ ${name}.png (${width}x${height}, raw=${rawBuffer.length}B -> lossless=${optimized.length}B, saved=${savedPct}%, edgeOpacityPx=${check.edgeOpacityCount})`
      );
    }
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

renderAll();
