/**
 * Pure offline GIF89a encoder with dynamic theme-aware 256-color palette
 * and LZW compression (no external dependencies or network calls).
 */

export interface GifFrameInput {
  width: number;
  height: number;
  /** RGBA byte buffer (length = width * height * 4) */
  rgba: Uint8ClampedArray | Uint8Array;
  /** Frame delay in milliseconds */
  delayMs: number;
}

export interface GifEncodeOptions {
  /** Seed RGB tuples [r, g, b] from the active theme so crisp UI text & accents never quantize poorly */
  themeSeedColors?: Array<[number, number, number]>;
  /** 0 = loop forever (default) */
  repeat?: number;
}

function buildQuantizedPalette(seedColors: Array<[number, number, number]> = []): Uint8Array {
  // 256 RGB triplets = 768 bytes
  const palette = new Uint8Array(256 * 3);
  const used = new Set<string>();
  let idx = 0;

  const pushColor = (r: number, g: number, b: number) => {
    if (idx >= 256) return;
    const rr = Math.max(0, Math.min(255, Math.round(r)));
    const gg = Math.max(0, Math.min(255, Math.round(g)));
    const bb = Math.max(0, Math.min(255, Math.round(b)));
    const key = `${rr},${gg},${bb}`;
    if (used.has(key)) return;
    used.add(key);
    palette[idx * 3] = rr;
    palette[idx * 3 + 1] = gg;
    palette[idx * 3 + 2] = bb;
    idx += 1;
  };

  // Reserve priority exact theme colors + crisp grayscale ramp
  for (const [r, g, b] of seedColors) {
    pushColor(r, g, b);
  }
  const grays = [0, 24, 48, 72, 96, 128, 160, 192, 224, 240, 248, 255];
  for (const g of grays) {
    pushColor(g, g, g);
  }

  // Fill remaining slots from uniform 6x6x6 RGB cube (216 colors)
  const levels = [0, 51, 102, 153, 204, 255];
  for (const r of levels) {
    for (const g of levels) {
      for (const b of levels) {
        if (idx >= 256) break;
        pushColor(r, g, b);
      }
      if (idx >= 256) break;
    }
    if (idx >= 256) break;
  }

  return palette;
}

function mapRgbaToPaletteIndices(
  rgba: Uint8ClampedArray | Uint8Array,
  palette: Uint8Array
): Uint8Array {
  const pixelCount = Math.floor(rgba.length / 4);
  const indices = new Uint8Array(pixelCount);
  const cache = new Map<number, number>();

  for (let p = 0; p < pixelCount; p++) {
    const off = p * 4;
    const r = rgba[off];
    const g = rgba[off + 1];
    const b = rgba[off + 2];

    // Quantize cache key to 15-bit RGB (5 bits/ch) for massive speedup on flat UI surfaces
    const key = ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3);
    const cached = cache.get(key);
    if (cached !== undefined) {
      indices[p] = cached;
      continue;
    }

    let bestIdx = 0;
    let bestDist = Number.POSITIVE_INFINITY;
    for (let c = 0; c < 256; c++) {
      const dr = r - palette[c * 3];
      const dg = g - palette[c * 3 + 1];
      const db = b - palette[c * 3 + 2];
      const dist = dr * dr * 2 + dg * dg * 4 + db * db;
      if (dist < bestDist) {
        bestDist = dist;
        bestIdx = c;
        if (dist === 0) break;
      }
    }
    cache.set(key, bestIdx);
    indices[p] = bestIdx;
  }

  return indices;
}

function lzwEncodeGif(indices: Uint8Array, minCodeSize: number = 8): Uint8Array {
  const clearCode = 1 << minCodeSize;
  const endCode = clearCode + 1;
  const out: number[] = [];

  let curByte = 0;
  let curBits = 0;
  const writeBits = (code: number, bitLen: number) => {
    curByte |= code << curBits;
    curBits += bitLen;
    while (curBits >= 8) {
      out.push(curByte & 0xff);
      curByte >>= 8;
      curBits -= 8;
    }
  };

  let dict = new Map<number, number>();
  let nextCode = endCode + 1;
  let codeSize = minCodeSize + 1;

  const resetDict = () => {
    dict = new Map<number, number>();
    nextCode = endCode + 1;
    codeSize = minCodeSize + 1;
  };

  writeBits(clearCode, codeSize);

  if (indices.length === 0) {
    writeBits(endCode, codeSize);
    if (curBits > 0) out.push(curByte & 0xff);
    return new Uint8Array(out);
  }

  let prefix = indices[0];
  for (let i = 1; i < indices.length; i++) {
    const ch = indices[i];
    const key = (prefix << 12) | ch;
    const found = dict.get(key);
    if (found !== undefined) {
      prefix = found;
    } else {
      writeBits(prefix, codeSize);
      if (nextCode < 4096) {
        dict.set(key, nextCode);
        nextCode += 1;
        if (nextCode > 1 << codeSize && codeSize < 12) {
          codeSize += 1;
        }
      } else {
        writeBits(clearCode, codeSize);
        resetDict();
      }
      prefix = ch;
    }
  }

  writeBits(prefix, codeSize);
  writeBits(endCode, codeSize);
  if (curBits > 0) {
    out.push(curByte & 0xff);
  }

  return new Uint8Array(out);
}

export function encodeCanvasFramesToGif(
  frames: GifFrameInput[],
  options: GifEncodeOptions = {}
): Uint8Array {
  if (frames.length === 0) {
    throw new Error('Cannot encode empty GIF frame list.');
  }
  const width = Math.max(1, Math.floor(frames[0].width));
  const height = Math.max(1, Math.floor(frames[0].height));
  const palette = buildQuantizedPalette(options.themeSeedColors);
  const repeat = options.repeat ?? 0;

  const bytes: number[] = [];
  const pushStr = (s: string) => {
    for (let i = 0; i < s.length; i++) bytes.push(s.charCodeAt(i));
  };
  const pushU16 = (v: number) => {
    bytes.push(v & 0xff, (v >> 8) & 0xff);
  };

  // 1. Header
  pushStr('GIF89a');

  // 2. Logical Screen Descriptor (Global Color Table flag + 7-bit color res + 8-bit GCT size 256)
  pushU16(width);
  pushU16(height);
  bytes.push(0xf7, 0x00, 0x00);

  // 3. Global Color Table (768 bytes)
  for (let i = 0; i < palette.length; i++) {
    bytes.push(palette[i]);
  }

  // 4. Netscape 2.0 Application Extension (Looping)
  bytes.push(0x21, 0xff, 0x0b);
  pushStr('NETSCAPE2.0');
  bytes.push(0x03, 0x01);
  pushU16(repeat);
  bytes.push(0x00);

  // 5. Image Frames
  for (const frame of frames) {
    const delayCs = Math.max(2, Math.round(frame.delayMs / 10));

    // Graphic Control Extension (Disposal = 1 leave in place, no transparency)
    bytes.push(0x21, 0xf9, 0x04, 0x04);
    pushU16(delayCs);
    bytes.push(0x00, 0x00);

    // Image Descriptor
    bytes.push(0x2c);
    pushU16(0);
    pushU16(0);
    pushU16(width);
    pushU16(height);
    bytes.push(0x00); // Use global color table

    // LZW Image Data
    const minCodeSize = 8;
    bytes.push(minCodeSize);
    const indices = mapRgbaToPaletteIndices(frame.rgba, palette);
    const compressed = lzwEncodeGif(indices, minCodeSize);

    let offset = 0;
    while (offset < compressed.length) {
      const chunkLen = Math.min(255, compressed.length - offset);
      bytes.push(chunkLen);
      for (let i = 0; i < chunkLen; i++) {
        bytes.push(compressed[offset + i]);
      }
      offset += chunkLen;
    }
    bytes.push(0x00); // Block terminator
  }

  // 6. GIF Trailer
  bytes.push(0x3b);
  return new Uint8Array(bytes);
}
