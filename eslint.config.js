import securityRules from '@firebase/eslint-plugin-security-rules';

export default [
  {
    ignores: ['dist/**/*', 'node_modules/**/*', 'src/**/*', 'server.ts'],
  },
  {
    ...securityRules.configs['flat/recommended'],
    files: ['**/*.rules'],
  },
];
