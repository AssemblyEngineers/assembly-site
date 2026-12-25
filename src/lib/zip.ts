import { crc32, deflateRawSync } from 'node:zlib';

/** Midnight on the first day a zip file can name, so that the same files make the same zip. */
const DATE = (1 << 5) | 1;

/** Packs files into a zip. */
export function zip(files: { path: string; content: Uint8Array }[]): Uint8Array<ArrayBuffer> {
  const parts: Buffer[] = [];
  const index: Buffer[] = [];
  let at = 0;
  for (const { path, content } of files) {
    const name = Buffer.from(path, 'utf8');
    const packed = deflateRawSync(content, { level: 9 });
    // Version 2.0, names in UTF-8, deflated, then the date, checksum and sizes.
    const facts = Buffer.alloc(26);
    facts.writeUInt16LE(20, 0);
    facts.writeUInt16LE(0x0800, 2);
    facts.writeUInt16LE(8, 4);
    facts.writeUInt16LE(DATE, 8);
    facts.writeUInt32LE(crc32(content), 10);
    facts.writeUInt32LE(packed.length, 14);
    facts.writeUInt32LE(content.length, 18);
    facts.writeUInt16LE(name.length, 22);
    const header = Buffer.concat([Buffer.from('PK\x03\x04', 'latin1'), facts, name]);
    const entry = Buffer.alloc(14);
    // An ordinary file that its owner can write and others can read.
    entry.writeUInt32LE((0o100644 << 16) >>> 0, 6);
    entry.writeUInt32LE(at, 10);
    // Made on Unix, so that the file mode above counts.
    index.push(Buffer.concat([Buffer.from('PK\x01\x02\x14\x03', 'latin1'), facts, entry, name]));
    parts.push(header, packed);
    at += header.length + packed.length;
  }
  const listing = Buffer.concat(index);
  const end = Buffer.alloc(22);
  end.write('PK\x05\x06', 'latin1');
  end.writeUInt16LE(files.length, 8);
  end.writeUInt16LE(files.length, 10);
  end.writeUInt32LE(listing.length, 12);
  end.writeUInt32LE(at, 16);
  return new Uint8Array(Buffer.concat([...parts, listing, end]));
}
