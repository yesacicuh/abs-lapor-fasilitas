module.exports = {
  testEnvironment: 'node',
  setupFiles: ['./jest.setup.cjs'],
  transformIgnorePatterns: ['node_modules/(?!(uuid)/)'],
};