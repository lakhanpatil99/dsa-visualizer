import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as si from 'simple-icons';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const OUT_DIR = path.resolve(__dirname, '../public/system-design/icons/brands');

const BRANDS = [
  { file: 'kafka.svg', key: 'siApachekafka', gradStart: '#374151', gradEnd: '#111827' },
  { file: 'redis.svg', key: 'siRedis', gradStart: '#EF4444', gradEnd: '#B91C1C' },
  { file: 'rabbitmq.svg', key: 'siRabbitmq', gradStart: '#FF7A18', gradEnd: '#C2410C' },
  { file: 'postgresql.svg', key: 'siPostgresql', gradStart: '#4F77E8', gradEnd: '#2B4C9B' },
  { file: 'mysql.svg', key: 'siMysql', gradStart: '#4E86B0', gradEnd: '#005A7A' },
  { file: 'mongodb.svg', key: 'siMongodb', gradStart: '#4DB33D', gradEnd: '#166534' },
  { file: 'cassandra.svg', key: 'siApachecassandra', gradStart: '#1AA3D1', gradEnd: '#0E5F82' },
  { file: 'elasticsearch.svg', key: 'siElasticsearch', gradStart: '#0B7A9E', gradEnd: '#004258' },
  { file: 'nginx.svg', key: 'siNginx', gradStart: '#10B956', gradEnd: '#047835' },
  { file: 'docker.svg', key: 'siDocker', gradStart: '#3897F0', gradEnd: '#1D4ED8' },
  { file: 'kubernetes.svg', key: 'siKubernetes', gradStart: '#3B7DF0', gradEnd: '#1E40AF' },
];

fs.mkdirSync(OUT_DIR, { recursive: true });

for (const brand of BRANDS) {
  const icon = si[brand.key];
  if (!icon) {
    throw new Error(`Missing simple-icons export: ${brand.key}`);
  }
  const gradId = `g-brand-${brand.file.replace('.svg', '')}`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" width="96" height="96" role="img" aria-label="${icon.title}"><defs><linearGradient id="${gradId}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${brand.gradStart}"/><stop offset="1" stop-color="${brand.gradEnd}"/></linearGradient></defs><rect width="48" height="48" rx="12" fill="url(#${gradId})"/><rect x=".5" y=".5" width="47" height="47" rx="11.5" fill="none" stroke="#fff" stroke-opacity=".22"/><g transform="translate(11 11) scale(1.0833)" fill="#fff"><path d="${icon.path}"/></g></svg>\n`;
  fs.writeFileSync(path.join(OUT_DIR, brand.file), svg, 'utf8');
}

console.log(`Generated ${BRANDS.length} brand SVGs in ${OUT_DIR}`);
