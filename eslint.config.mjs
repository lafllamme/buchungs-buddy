import antfu from '@antfu/eslint-config'

export default antfu(
  {
    type: 'lib',
    typescript: true,
    stylistic: false,
    ignores: [
      'dist/**',
      'node_modules/**',
      'output/**',
    ],
  },
  {
    rules: {
      'antfu/if-newline': 'off',
      'jsonc/sort-keys': 'off',
      'no-console': 'off',
      'node/prefer-global/process': 'off',
      'perfectionist/sort-imports': 'off',
      'regexp/no-contradiction-with-assertion': 'off',
      'regexp/no-dupe-disjunctions': 'off',
      'regexp/no-super-linear-backtracking': 'off',
      'regexp/no-useless-escape': 'off',
      'style/arrow-parens': 'off',
      'style/brace-style': 'off',
      'style/member-delimiter-style': 'off',
      'style/operator-linebreak': 'off',
      'ts/consistent-type-definitions': 'off',
      'unicorn/prefer-dom-node-text-content': 'off',
      'vitest/consistent-test-it': ['error', { fn: 'it' }],
    },
  },
)
