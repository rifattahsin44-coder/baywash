module.exports = {
  testEnvironment: "node",
  roots: ["<rootDir>/packages/shared", "<rootDir>/packages/ui"],
  transform: { "^.+\\.ts$": "<rootDir>/scripts/jest-typescript.cjs" },
  collectCoverageFrom: ["packages/shared/src/**/*.ts"],
  coverageThreshold: {
    global: { lines: 90, statements: 90, branches: 90, functions: 90 },
  },
};
