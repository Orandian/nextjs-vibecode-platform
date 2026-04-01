/**
 * Minimal ZIP file builder (no external dependencies).
 * Uses STORED (uncompressed) method — compatible with all ZIP tools.
 */

function crc32(data: Uint8Array): number {
  const table = makeCrc32Table();
  let crc = 0xffffffff;
  for (let i = 0; i < data.length; i++) {
    crc = (crc >>> 8) ^ table[(crc ^ data[i]) & 0xff];
  }
  return (crc ^ 0xffffffff) >>> 0;
}

let crc32TableCache: Uint32Array | null = null;
function makeCrc32Table(): Uint32Array {
  if (crc32TableCache) return crc32TableCache;
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c;
  }
  return (crc32TableCache = t);
}

function writeUint16LE(view: DataView, offset: number, value: number) {
  view.setUint16(offset, value, true);
}
function writeUint32LE(view: DataView, offset: number, value: number) {
  view.setUint32(offset, value, true);
}

export interface ZipEntry {
  name: string;   // file path inside zip (e.g. "src/App.tsx")
  data: string;   // file content as string
}

export function buildZip(entries: ZipEntry[]): Uint8Array {
  const encoder = new TextEncoder();
  const parts: Uint8Array[] = [];
  const centralDirs: Uint8Array[] = [];
  let offset = 0;

  // DOS date: 0x5400 = Jan 1 2010 (placeholder)
  const dosDate = 0x5400;
  const dosTime = 0x0000;

  for (const entry of entries) {
    const nameBytes = encoder.encode(entry.name);
    const dataBytes = encoder.encode(entry.data);
    const crc = crc32(dataBytes);

    // Local file header
    const localHeader = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(localHeader.buffer);
    writeUint32LE(lv, 0, 0x04034b50);       // signature
    writeUint16LE(lv, 4, 20);               // version needed (2.0)
    writeUint16LE(lv, 6, 0);                // general purpose bit flag
    writeUint16LE(lv, 8, 0);                // compression method: STORED
    writeUint16LE(lv, 10, dosTime);         // last mod time
    writeUint16LE(lv, 12, dosDate);         // last mod date
    writeUint32LE(lv, 14, crc);             // crc-32
    writeUint32LE(lv, 18, dataBytes.length); // compressed size
    writeUint32LE(lv, 22, dataBytes.length); // uncompressed size
    writeUint16LE(lv, 26, nameBytes.length); // file name length
    writeUint16LE(lv, 28, 0);               // extra field length
    localHeader.set(nameBytes, 30);

    parts.push(localHeader);
    parts.push(dataBytes);

    // Central directory header
    const central = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(central.buffer);
    writeUint32LE(cv, 0, 0x02014b50);       // signature
    writeUint16LE(cv, 4, 20);               // version made by
    writeUint16LE(cv, 6, 20);               // version needed
    writeUint16LE(cv, 8, 0);                // general purpose bit flag
    writeUint16LE(cv, 10, 0);               // compression method: STORED
    writeUint16LE(cv, 12, dosTime);         // last mod time
    writeUint16LE(cv, 14, dosDate);         // last mod date
    writeUint32LE(cv, 16, crc);             // crc-32
    writeUint32LE(cv, 20, dataBytes.length); // compressed size
    writeUint32LE(cv, 24, dataBytes.length); // uncompressed size
    writeUint16LE(cv, 28, nameBytes.length); // file name length
    writeUint16LE(cv, 30, 0);               // extra field length
    writeUint16LE(cv, 32, 0);               // file comment length
    writeUint16LE(cv, 34, 0);               // disk number start
    writeUint16LE(cv, 36, 0);               // internal file attributes
    writeUint32LE(cv, 38, 0);               // external file attributes
    writeUint32LE(cv, 42, offset);          // relative offset of local header
    central.set(nameBytes, 46);

    centralDirs.push(central);
    offset += localHeader.length + dataBytes.length;
  }

  // End of central directory
  const centralSize = centralDirs.reduce((s, c) => s + c.length, 0);
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  writeUint32LE(ev, 0, 0x06054b50);         // signature
  writeUint16LE(ev, 4, 0);                   // disk number
  writeUint16LE(ev, 6, 0);                   // disk with central dir
  writeUint16LE(ev, 8, entries.length);      // entries on this disk
  writeUint16LE(ev, 10, entries.length);     // total entries
  writeUint32LE(ev, 12, centralSize);        // size of central dir
  writeUint32LE(ev, 16, offset);             // offset of central dir
  writeUint16LE(ev, 20, 0);                  // comment length

  // Merge all parts
  const all = [...parts, ...centralDirs, eocd];
  const total = all.reduce((s, p) => s + p.length, 0);
  const result = new Uint8Array(total);
  let pos = 0;
  for (const p of all) {
    result.set(p, pos);
    pos += p.length;
  }
  return result;
}

export function downloadZip(filename: string, entries: ZipEntry[]): void {
  const bytes = buildZip(entries);
  const blob = new Blob([bytes], { type: "application/zip" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
