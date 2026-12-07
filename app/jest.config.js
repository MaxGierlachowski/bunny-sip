module.exports = {
  preset: 'jest-expo',
  moduleNameMapper: { '^@/(.*)$': '<rootDir>/src/$1', '^@shared/(.*)$': '<rootDir>/../shared/$1' },
  testPathIgnorePatterns: ['/node_modules/', '/e2e/'],
}
