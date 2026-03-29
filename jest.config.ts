import type { Config } from '@jest/types';

const config: Config.InitialOptions = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  testTimeout: 30000,
  restoreMocks: true,
  maxWorkers: 1,
};

export default config;
