/**
 * Jest 测试环境设置
 */

// 设置全局测试环境
global.wx = {
  // 存储API
  getStorageSync: jest.fn((key) => {
    const storage = global.__mockStorage || {};
    return storage[key];
  }),
  setStorageSync: jest.fn((key, value) => {
    if (!global.__mockStorage) {
      global.__mockStorage = {};
    }
    global.__mockStorage[key] = value;
  }),
  removeStorageSync: jest.fn((key) => {
    if (global.__mockStorage) {
      delete global.__mockStorage[key];
    }
  }),
  
  // 网络API
  request: jest.fn(),
  downloadFile: jest.fn(),
  uploadFile: jest.fn(),
  
  // 媒体API
  getRecorderManager: jest.fn(() => ({
    start: jest.fn(),
    stop: jest.fn(),
    onStart: jest.fn(),
    onStop: jest.fn(),
    onError: jest.fn()
  })),
  createInnerAudioContext: jest.fn(() => ({
    play: jest.fn(),
    stop: jest.fn(),
    onPlay: jest.fn(),
    onEnded: jest.fn(),
    onError: jest.fn()
  })),
  
  // 界面API
  showToast: jest.fn(),
  showLoading: jest.fn(),
  hideLoading: jest.fn(),
  showModal: jest.fn(),
  showActionSheet: jest.fn(),
  
  // 导航API
  navigateTo: jest.fn(),
  redirectTo: jest.fn(),
  switchTab: jest.fn(),
  navigateBack: jest.fn(),
  
  // 用户信息API
  getUserProfile: jest.fn(),
  getUserInfo: jest.fn(),
  login: jest.fn(),
  
  // 授权API
  authorize: jest.fn(),
  openSetting: jest.fn(),
  getSetting: jest.fn(),
  
  // 其他API
  getSystemInfoSync: jest.fn(() => ({
    windowWidth: 375,
    windowHeight: 667,
    pixelRatio: 2
  })),
  
  cloud: {
    init: jest.fn(),
    callFunction: jest.fn(),
    database: jest.fn(() => ({
      collection: jest.fn()
    })),
    uploadFile: jest.fn(),
    downloadFile: jest.fn(),
    getTempFileURL: jest.fn()
  }
};

// 设置全局getApp
global.getApp = jest.fn(() => ({
  globalData: {
    userInfo: null,
    isLoggedIn: false
  }
}));

// 设置全局Page
global.Page = jest.fn((options) => options);

// 设置全局App
global.App = jest.fn((options) => options);

// 设置全局Component
global.Component = jest.fn((options) => options);

// 设置全局Behavior
global.Behavior = jest.fn((options) => options);

// 模拟fetch
global.fetch = jest.fn(() =>
  Promise.resolve({
    ok: true,
    status: 200,
    json: jest.fn(() => Promise.resolve({})),
    text: jest.fn(() => Promise.resolve(''))
  })
);

// 清理函数
global.clearMockStorage = () => {
  global.__mockStorage = {};
};

// 在每个测试前清理
beforeEach(() => {
  global.clearMockStorage();
  jest.clearAllMocks();
});

// 在所有测试后清理
afterAll(() => {
  delete global.__mockStorage;
});

console.log('测试环境已初始化');
