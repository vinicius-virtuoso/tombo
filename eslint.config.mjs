import js from '@eslint/js';
import ts from 'typescript-eslint';

export default ts.config(
  { ignores: ['**/dist/**', '**/.next/**', '**/out/**', '**/drizzle/**', '**/next-env.d.ts', '**/api-types.ts'] },
  js.configs.recommended,
  ...ts.configs.recommended,
);
