import "server-only";

function concatChunks(chunks: readonly Uint8Array[]): Uint8Array {
  const total = chunks.reduce((sum, item) => sum + item.byteLength, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return out;
}

function stripJpegMetadata(bytes: Uint8Array): Uint8Array {
  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) return bytes;
  const kept: Uint8Array[] = [bytes.subarray(0, 2)];
  let pos = 2;
  let strippedAny = false;

  while (pos < bytes.length) {
    if (bytes[pos] !== 0xff) return bytes;
    const segStart = pos;
    while (pos < bytes.length && bytes[pos] === 0xff) pos += 1;
    if (pos >= bytes.length) break;
    const marker = bytes[pos];
    pos += 1;

    // EOI atau SOS (data piksel terkompresi sampai akhir berkas)
    if (marker === 0xd9 || marker === 0xda) {
      kept.push(bytes.subarray(segStart));
      return strippedAny ? concatChunks(kept) : bytes;
    }
    // Marker berdiri sendiri tanpa panjang segmen
    if ((marker >= 0xd0 && marker <= 0xd7) || marker === 0x01) {
      kept.push(bytes.subarray(segStart, pos));
      continue;
    }
    if (pos + 2 > bytes.length) return bytes;
    const segLen = (bytes[pos] << 8) | bytes[pos + 1];
    if (segLen < 2 || pos + segLen > bytes.length) return bytes;

    const isMetadata = (marker >= 0xe1 && marker <= 0xef) || marker === 0xfe;
    if (isMetadata) {
      strippedAny = true;
    } else {
      kept.push(bytes.subarray(segStart, pos + segLen));
    }
    pos += segLen;
  }
  return strippedAny ? concatChunks(kept) : bytes;
}

const PNG_META_CHUNKS = new Set(["eXIf", "tEXt", "zTXt", "iTXt", "tIME"]);

function stripPngMetadata(bytes: Uint8Array): Uint8Array {
  if (bytes.length < 20) return bytes;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const kept: Uint8Array[] = [bytes.subarray(0, 8)];
  let pos = 8;
  let strippedAny = false;
  let sawIend = false;

  while (pos < bytes.length) {
    if (pos + 12 > bytes.length) return bytes;
    const length = view.getUint32(pos, false);
    const total = 12 + length;
    if (pos + total > bytes.length) return bytes;
    const type = String.fromCharCode(bytes[pos + 4], bytes[pos + 5], bytes[pos + 6], bytes[pos + 7]);
    if (PNG_META_CHUNKS.has(type)) {
      strippedAny = true;
    } else {
      kept.push(bytes.subarray(pos, pos + total));
    }
    pos += total;
    if (type === "IEND") {
      sawIend = true;
      break;
    }
  }
  return sawIend && strippedAny ? concatChunks(kept) : bytes;
}

const WEBP_META_CHUNKS = new Set(["EXIF", "XMP "]);

function stripWebpMetadata(bytes: Uint8Array): Uint8Array {
  if (bytes.length < 20) return bytes;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const kept: Uint8Array[] = [];
  let pos = 12;
  let strippedAny = false;

  while (pos < bytes.length) {
    if (pos + 8 > bytes.length) return bytes;
    const fourCC = String.fromCharCode(bytes[pos], bytes[pos + 1], bytes[pos + 2], bytes[pos + 3]);
    const size = view.getUint32(pos + 4, true);
    const padded = size + (size % 2);
    const total = 8 + padded;
    if (pos + 8 + size > bytes.length) return bytes;
    const end = Math.min(bytes.length, pos + total);
    if (WEBP_META_CHUNKS.has(fourCC)) {
      strippedAny = true;
    } else {
      kept.push(bytes.subarray(pos, end));
    }
    pos = end;
  }
  if (!strippedAny) return bytes;
  const payloadLen = kept.reduce((sum, item) => sum + item.byteLength, 0);
  const header = new Uint8Array(12);
  header.set(bytes.subarray(0, 12));
  new DataView(header.buffer).setUint32(4, 4 + payloadLen, true);
  return concatChunks([header, ...kept]);
}

// Menghapus metadata EXIF, titik koordinat GPS, nomor seri kamera, dan komentar dari berkas gambar sebelum disimpan.
export function stripImageMetadata(bytes: Uint8Array, mime: "image/png" | "image/jpeg" | "image/webp"): Uint8Array {
  switch (mime) {
    case "image/jpeg": return stripJpegMetadata(bytes);
    case "image/png": return stripPngMetadata(bytes);
    case "image/webp": return stripWebpMetadata(bytes);
  }
}
