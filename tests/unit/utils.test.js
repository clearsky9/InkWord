/**
 * 工具函数单元测试
 * 测试覆盖率目标：80%+
 */

const utils = require('../../cloudfunctions/common/utils');
const constants = require('../../cloudfunctions/common/constants');

describe('工具函数测试', () => {
  
  describe('createResponse', () => {
    test('应该返回正确的响应格式', () => {
      const response = utils.createResponse(0, { test: 'data' }, '成功');
      expect(response).toEqual({
        code: 0,
        data: { test: 'data' },
        message: '成功'
      });
    });
    
    test('应该使用默认消息', () => {
      const response = utils.createResponse(400, null);
      expect(response.code).toBe(400);
      expect(response.message).toBe('参数错误');
    });
    
    test('应该处理未知状态码', () => {
      const response = utils.createResponse(999, null);
      expect(response.message).toBe('未知错误');
    });
  });
  
  describe('validateParams', () => {
    test('应该验证必填参数存在', () => {
      const params = { word: 'test', meaning: '测试' };
      const result = utils.validateParams(params, ['word', 'meaning']);
      expect(result.valid).toBe(true);
      expect(result.missing).toEqual([]);
    });
    
    test('应该检测缺失参数', () => {
      const params = { word: 'test' };
      const result = utils.validateParams(params, ['word', 'meaning']);
      expect(result.valid).toBe(false);
      expect(result.missing).toContain('meaning');
    });
    
    test('应该检测空字符串', () => {
      const params = { word: '', meaning: '测试' };
      const result = utils.validateParams(params, ['word', 'meaning']);
      expect(result.valid).toBe(false);
      expect(result.missing).toContain('word');
    });
    
    test('应该检测null值', () => {
      const params = { word: null, meaning: '测试' };
      const result = utils.validateParams(params, ['word', 'meaning']);
      expect(result.valid).toBe(false);
      expect(result.missing).toContain('word');
    });
    
    test('应该检测undefined值', () => {
      const params = { meaning: '测试' };
      const result = utils.validateParams(params, ['word', 'meaning']);
      expect(result.valid).toBe(false);
      expect(result.missing).toContain('word');
    });
  });
  
  describe('safeJSONParse', () => {
    test('应该正确解析JSON字符串', () => {
      const json = '{"name": "test", "value": 123}';
      const result = utils.safeJSONParse(json);
      expect(result).toEqual({ name: 'test', value: 123 });
    });
    
    test('应该处理无效JSON', () => {
      const invalidJson = 'not valid json';
      const result = utils.safeJSONParse(invalidJson, {});
      expect(result).toEqual({});
    });
    
    test('应该使用默认返回值', () => {
      const invalidJson = 'not valid json';
      const result = utils.safeJSONParse(invalidJson);
      expect(result).toBeNull();
    });
    
    test('应该解析嵌套JSON', () => {
      const json = '{"examples": [{"sentence": "Hello"}]}';
      const result = utils.safeJSONParse(json);
      expect(result.examples).toHaveLength(1);
      expect(result.examples[0].sentence).toBe('Hello');
    });
  });
  
  describe('generateCacheKey', () => {
    test('应该生成正确的缓存键', () => {
      const key = utils.generateCacheKey('example', 'hello');
      expect(key).toBe('example:hello');
    });
    
    test('应该处理复杂键值', () => {
      const key = utils.generateCacheKey('example', 'word_meaning_level_3');
      expect(key).toBe('example:word_meaning_level_3');
    });
  });
  
  describe('calculateExpireTime', () => {
    test('应该计算正确的过期时间', () => {
      const now = new Date();
      const expireTime = utils.calculateExpireTime(7);
      const expectedDate = new Date(now);
      expectedDate.setDate(expectedDate.getDate() + 7);
      
      expect(expireTime.getDate()).toBe(expectedDate.getDate());
    });
    
    test('应该处理不同天数', () => {
      const expireTime = utils.calculateExpireTime(30);
      const now = new Date();
      const expectedDate = new Date(now);
      expectedDate.setDate(expectedDate.getDate() + 30);
      
      expect(expireTime.getDate()).toBe(expectedDate.getDate());
    });
  });
  
  describe('filterSensitiveWords', () => {
    test('应该过滤敏感词', () => {
      const text = 'This is a test with 暴力 content';
      const result = utils.filterSensitiveWords(text);
      expect(result).not.toContain('暴力');
      expect(result).toContain('**');
    });
    
    test('应该处理多个敏感词', () => {
      const text = '暴力 色情 赌博';
      const result = utils.filterSensitiveWords(text);
      expect(result).not.toContain('暴力');
      expect(result).not.toContain('色情');
      expect(result).not.toContain('赌博');
    });
    
    test('应该处理英文敏感词', () => {
      const text = 'This contains terrorist content';
      const result = utils.filterSensitiveWords(text);
      expect(result).not.toContain('terrorist');
    });
    
    test('应该保留正常文本', () => {
      const text = 'This is a normal sentence';
      const result = utils.filterSensitiveWords(text);
      expect(result).toBe(text);
    });
  });
  
  describe('generateUniqueId', () => {
    test('应该生成唯一ID', () => {
      const id1 = utils.generateUniqueId();
      const id2 = utils.generateUniqueId();
      expect(id1).not.toBe(id2);
    });
    
    test('应该生成字符串ID', () => {
      const id = utils.generateUniqueId();
      expect(typeof id).toBe('string');
      expect(id.length).toBeGreaterThan(0);
    });
  });
  
  describe('formatDate', () => {
    test('应该格式化日期', () => {
      const date = new Date('2026-03-04 15:30:45');
      const result = utils.formatDate(date);
      expect(result).toBe('2026-03-04 15:30:45');
    });
    
    test('应该使用默认日期', () => {
      const result = utils.formatDate();
      expect(result).toMatch(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/);
    });
    
    test('应该支持自定义格式', () => {
      const date = new Date('2026-03-04 15:30:45');
      const result = utils.formatDate(date, 'YYYY年MM月DD日');
      expect(result).toBe('2026年03月04日');
    });
  });
});

describe('常量配置测试', () => {
  test('应该包含AI配置', () => {
    expect(constants.AI_CONFIG).toBeDefined();
    expect(constants.AI_CONFIG.MODEL).toBe('qwen-plus');
    expect(constants.AI_CONFIG.MAX_TOKENS).toBe(500);
  });
  
  test('应该包含响应状态码', () => {
    expect(constants.RESPONSE_CODE.SUCCESS).toBe(0);
    expect(constants.RESPONSE_CODE.PARAM_ERROR).toBe(400);
    expect(constants.RESPONSE_CODE.SERVER_ERROR).toBe(500);
  });
  
  test('应该包含场景配置', () => {
    expect(constants.SCENARIOS.SHOPPING).toBeDefined();
    expect(constants.SCENARIOS.RESTAURANT).toBeDefined();
    expect(constants.SCENARIOS.TRAVEL).toBeDefined();
  });
  
  test('应该包含数据库集合名', () => {
    expect(constants.COLLECTIONS.USERS).toBe('users');
    expect(constants.COLLECTIONS.DIALOGUES).toBe('dialogues');
  });
});
