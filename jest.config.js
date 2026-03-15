/** @type {import("ts-jest").JestConfigWithTsJest} */
module.exports = {
    verbose: true,
    preset: 'ts-jest',
    testEnvironment: 'node',
    coverageProvider: 'v8',
    silent: false,
    testPathIgnorePatterns: ['/node_modules/', '/dist/'],
    globalSetup: '<rootDir>/test/setup/globalSetup.ts',
    globalTeardown: '<rootDir>/test/setup/globalTeardown.ts',
    setupFiles: ['<rootDir>/test/setup/env.ts'],
    setupFilesAfterEnv: ['<rootDir>/test/setup/setup.ts'],
};
