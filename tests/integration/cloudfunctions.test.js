/**
 * 云函数集成测试
 * 测试云函数的整体功能和协作
 */

// 模拟云开发环境
const mockCloud = {
  init: jest.fn(),
  database: jest.fn(() => ({
    collection: jest.fn(() => ({
      where: jest.fn().mockReturnThis(),
      limit: jest.fn().mockReturnThis(),
      get: jest.fn().mockResolvedValue({ data: [] }),
      add: jest.fn().mockResolvedValue({ _id: 'mock-id' }),
      doc: jest.fn(() => ({
        get: jest.fn().mockResolvedValue({ data: null }),
        update: jest.fn().mockResolvedValue({})
      }))
    })),
    command: {
      gt: jest.fn()
    }
  }))
};

jest.mock('wx-server-sdk', () => mockCloud);

describe('云函数集成测试', () => {
  
  beforeEach(() => {
    jest.clearAllMocks();
  });
  
  describe('generateExamples 云函数', () => {
    test('应该正确处理参数缺失', async () => {
      const { main } = require('../../cloudfunctions/generateExamples/index');
      
      const result = await main({ word: 'hello' }, {});
      
      expect(result.code).toBe(400);
      expect(result.message).toContain('meaning');
    });
    
    test('应该返回正确的响应格式', async () => {
      const { main } = require('../../cloudfunctions/generateExamples/index');
      
      const result = await main({ 
        word: 'hello', 
        meaning: '你好',
        level: 'beginner',
        count: 3
      }, {});
      
      expect(result).toHaveProperty('code');
      expect(result).toHaveProperty('data');
      expect(result).toHaveProperty('message');
    });
  });
  
  describe('chatWithAI 云函数', () => {
    test('应该支持创建会话', async () => {
      const { main } = require('../../cloudfunctions/chatWithAI/index');
      
      const result = await main({
        action: 'create',
        scenario: 'daily',
        openid: 'test-openid'
      }, {});
      
      expect(result.code).toBe(0);
    });
    
    test('应该验证会话参数', async () => {
      const { main } = require('../../cloudfunctions/chatWithAI/index');
      
      const result = await main({
        action: 'chat',
        sessionId: '',
        userInput: 'hello'
      }, {});
      
      expect(result.code).toBe(400);
    });
    
    test('应该支持获取历史记录', async () => {
      const { main } = require('../../cloudfunctions/chatWithAI/index');
      
      const result = await main({
        action: 'getHistory',
        sessionId: 'test-session-id',
        openid: 'test-openid'
      }, {});
      
      expect(result.code).toBe(0);
    });
  });
  
  describe('speechToText 云函数', () => {
    test('应该验证音频参数', async () => {
      const { main } = require('../../cloudfunctions/speechToText/index');
      
      const result = await main({}, {});
      
      expect(result.code).toBe(400);
      expect(result.message).toContain('音频');
    });
    
    test('应该处理音频URL', async () => {
      const { main } = require('../../cloudfunctions/speechToText/index');
      
      const result = await main({
        audioUrl: 'https://example.com/audio.mp3',
        language: 'en'
      }, {});
      
      expect(result.code).toBe(0);
      expect(result.data).toHaveProperty('text');
    });
    
    test('应该处理Base64音频', async () => {
      const { main } = require('../../cloudfunctions/speechToText/index');
      
      const result = await main({
        audioBase64: 'base64encodedstring',
        language: 'zh'
      }, {});
      
      expect(result.code).toBe(0);
    });
  });
  
  describe('textToSpeech 云函数', () => {
    test('应该验证文本参数', async () => {
      const { main } = require('../../cloudfunctions/textToSpeech/index');
      
      const result = await main({}, {});
      
      expect(result.code).toBe(400);
    });
    
    test('应该验证文本长度', async () => {
      const { main } = require('../../cloudfunctions/textToSpeech/index');
      
      const longText = 'a'.repeat(501);
      const result = await main({ text: longText }, {});
      
      expect(result.code).toBe(400);
    });
    
    test('应该处理正常文本', async () => {
      const { main } = require('../../cloudfunctions/textToSpeech/index');
      
      const result = await main({
        text: 'Hello, how are you?',
        language: 'en',
        speed: 0
      }, {});
      
      expect(result.code).toBe(0);
      expect(result.data).toHaveProperty('audioUrl');
    });
  });
  
  describe('evaluateDialogue 云函数', () => {
    test('应该验证会话ID', async () => {
      const { main } = require('../../cloudfunctions/evaluateDialogue/index');
      
      const result = await main({}, {});
      
      expect(result.code).toBe(400);
    });
    
    test('应该返回评价结果', async () => {
      const { main } = require('../../cloudfunctions/evaluateDialogue/index');
      
      const result = await main({
        sessionId: 'test-session-id',
        openid: 'test-openid'
      }, {});
      
      expect(result.code).toBe(0);
      expect(result.data).toHaveProperty('totalScore');
      expect(result.data).toHaveProperty('dimensions');
    });
  });
});

describe('云函数协作测试', () => {
  test('完整对话流程', async () => {
    // 1. 创建会话
    const chatModule = require('../../cloudfunctions/chatWithAI/index');
    const createResult = await chatModule.main({
      action: 'create',
      scenario: 'daily',
      openid: 'test-user'
    }, {});
    
    expect(createResult.code).toBe(0);
    expect(createResult.data.sessionId).toBeDefined();
    
    // 2. 发送消息
    const chatResult = await chatModule.main({
      action: 'chat',
      sessionId: createResult.data.sessionId,
      userInput: 'Hello!',
      openid: 'test-user'
    }, {});
    
    expect(chatResult.code).toBe(0);
    expect(chatResult.data.reply).toBeDefined();
    
    // 3. 获取历史
    const historyResult = await chatModule.main({
      action: 'getHistory',
      sessionId: createResult.data.sessionId,
      openid: 'test-user'
    }, {});
    
    expect(historyResult.code).toBe(0);
    expect(historyResult.data.messages).toBeDefined();
    
    // 4. 结束会话并评价
    const endResult = await chatModule.main({
      action: 'end',
      sessionId: createResult.data.sessionId,
      openid: 'test-user'
    }, {});
    
    expect(endResult.code).toBe(0);
  });
  
  test('AI例句生成和语音合成协作', async () => {
    // 1. 生成例句
    const generateModule = require('../../cloudfunctions/generateExamples/index');
    const generateResult = await generateModule.main({
      word: 'beautiful',
      meaning: '美丽的',
      level: 'intermediate',
      count: 3
    }, {});
    
    expect(generateResult.code).toBe(0);
    expect(generateResult.data.examples).toHaveLength(3);
    
    // 2. 语音合成第一个例句
    const ttsModule = require('../../cloudfunctions/textToSpeech/index');
    const ttsResult = await ttsModule.main({
      text: generateResult.data.examples[0].sentence,
      language: 'en'
    }, {});
    
    expect(ttsResult.code).toBe(0);
  });
});
