import ts from 'typescript-eslint';
export default ts.config(
  {
    ignores: [
      '**/dist/**',
      '**/.wrangler/**',
      'node_modules/**',
      '**/.venv/**',
      '.bean-knowledge/**',
    ],
  },
  ...ts.configs.recommended,
);
