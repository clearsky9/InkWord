/**
 * Jest 测试配置
 */

module.exports = {
  // 测试环境
  testEnvironment: 'node',
  
  // 测试文件匹配模式
  testMatch: [
    '**/tests/**/*.test.js'
  ],
  
  // 覆盖率收集目录
  collectCoverageFrom: [
    'utils/**/*.js',
    'cloudfunctions/**/*.js',
    '!**/node_modules/**',
    '!**/tests/**',
    '!**/config/**'
  ],
  
  // 覆盖率报告目录
  coverageDirectory: 'coverage',
  
  // 覆盖率报告格式
  coverageReporters: [
    'text',
    'text-summary',
    'lcov',
    'html'
  ],
  
  // 覆盖率阈值
  coverageThreshold: {
    global: {
      branches: 80,
      functions: 80,
      lines: 80,
      statements: 80
    }
  },
  
  // 模块路径别名
  moduleNameMapping: {
    '^@/(.*)$': '<rootDir>/$1'
  },
  
  // 设置文件
  setupFilesAfterEnv: ['<rootDir>/tests/setup.js'],
  
  // 测试超时时间
  testTimeout: 10000,
  
  // 忽略转换的模块
  transformIgnorePatterns: [
    '/node_modules/(?!wx-server-sdk)/'
  ],
  
  // 模块文件扩展名
  moduleFileExtensions: ['js', 'json'],
  
  // 是否显示详细输出
  verbose: true,
  
  // 失败时停止测试
  bail: 0,
  
  // 是否使用缓存
  cache: true,
  
  // 清除缓存
  clearMocks: true,
  
  // 恢复模拟
  restoreMocks: true
};
