import { defineConfig } from 'drizzle-kit';
import * as dotenv from 'dotenv';
dotenv.config();

const dbUrl = `postgres://${process.env.POSTGRES_USER || 'ignitestack'}:${process.env.POSTGRES_PASSWORD || 'ignitestack_secure_password_2025'}@${process.env.DB_HOST || 'localhost'}:${process.env.DB_PORT || '5432'}/${process.env.POSTGRES_DB || 'ignitestack_db'}`;

export default defineConfig({
  schema: './src/db/schema.ts',
  out: './drizzle',
  dialect: 'postgresql',
  dbCredentials: {
    url: dbUrl,
  },
  
  // 👇👇👇 این خط حیاتی رو اضافه کن 👇👇👇
  // معنی: "همه چی رو مدیریت کن، به جز اونایی که اسمشون با pg_stat شروع میشه"
  tablesFilter: ["!pg_stat_statements*"],
  
  verbose: true,
  strict: true,
});