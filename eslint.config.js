// Regras de qualidade do código (https://docs.expo.dev/guides/using-eslint/)
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');
const prettier = require('eslint-config-prettier');

module.exports = defineConfig([
  expoConfig,
  prettier, // desliga regras de formatação (quem cuida disso é o Prettier)
  {
    ignores: ['dist/*', 'backend/*', 'web-build/*', '.expo/*'],
  },
]);
