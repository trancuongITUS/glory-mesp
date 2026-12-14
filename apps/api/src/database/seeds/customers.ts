import { randomUUID } from 'node:crypto';
import dataSource from '../data-source.js';

const names = [
  'Cơ khí An Phú',
  'Bao bì Bình Minh',
  'Thiết bị Cửu Long',
  'Điện công nghiệp Đông Á',
  'Vật tư Gia Hưng',
  'Nội thất Hải Đăng',
  'Nhựa Hòa Phát',
  'Kim khí Khánh Linh',
  'Xây dựng Lam Sơn',
  'Thương mại Minh Châu',
  'Phụ tùng Nam Việt',
  'Dệt may Phú Thành',
  'Gia công Quang Minh',
  'Kho vận Tân Bình',
  'Sản xuất Việt Hưng',
];

const { options } = dataSource;
if (
  process.env.NODE_ENV === 'production' ||
  options.type !== 'postgres' ||
  !['localhost', '127.0.0.1', '::1'].includes(options.host ?? '')
) {
  throw new Error('Customer seed requires a local PostgreSQL database outside production.');
}

const codes = names.map((_, index) => `DEMO-KH-${String(index + 1).padStart(3, '0')}`);
const ids = names.map(() => randomUUID());
const active = names.map((_, index) => (index + 1) % 5 !== 0);

await dataSource.initialize();
try {
  const inserted: { code: string }[] = await dataSource.query(
    `INSERT INTO customers (id, code, name, is_active)
     SELECT * FROM unnest($1::uuid[], $2::text[], $3::text[], $4::boolean[])
     ON CONFLICT (code) DO NOTHING
     RETURNING code`,
    [ids, codes, names, active],
  );
  console.log(`Customers: inserted ${inserted.length}, skipped ${names.length - inserted.length}.`);
} finally {
  await dataSource.destroy();
}
