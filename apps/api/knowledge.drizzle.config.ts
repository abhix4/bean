import { defineConfig } from 'drizzle-kit';
export default defineConfig({
  schema: './src/db/knowledge-schema.ts',
  out: './knowledge-migrations',
  dialect: 'sqlite',
});
