module.exports = {
  testEnvironment: 'node',
  forceExit: true,
  setupFiles: ['./jest.setup.cjs'],
  transformIgnorePatterns: ['node_modules/(?!(uuid)/)'],
};