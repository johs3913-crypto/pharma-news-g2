// Even Hub 규격 아이콘(24x24, 투명 또는 #F4F4F4, 2x2 블록)을 icon.png로 생성
import { writeFileSync } from 'node:fs';
import { crc32, deflateSync } from 'node:zlib';

const ART = [
  '............',
  '.##########.',
  '.#........#.',
  '.#..##....#.',
  '.#..##.##.#.',
  '.#######..#.',
  '.#######..#.',
  '.#..##.##.#.',
  '.#..##....#.',
  '.#.######.#.',
  '.##########.',
  '............',
];
const raw = Buffer.concat(Array.from({ length: 24 }, (_, y) => Buffer.from([0,
  ...Array.from({ length: 24 }, (_, x) => (ART[y >> 1][x >> 1] === '#' ? [0xf4, 0xf4, 0xf4, 255] : [0, 0, 0, 0])).flat(),
])));
const chunk = (type, data) => {
  const body = Buffer.concat([Buffer.from(type), data]);
  const out = Buffer.alloc(body.length + 8);
  out.writeUInt32BE(data.length, 0);
  body.copy(out, 4);
  out.writeUInt32BE(crc32(body), body.length + 4);
  return out;
};
const ihdr = Buffer.from([0, 0, 0, 24, 0, 0, 0, 24, 8, 6, 0, 0, 0]);
writeFileSync(new URL('../icon.png', import.meta.url), Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0)),
]));
