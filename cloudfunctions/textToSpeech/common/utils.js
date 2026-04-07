/**
 * 工具函数
 */

const fetch = require('node-fetch');
const constants = require('./constants');

/**
 * 统一响应格式
 * @param {number} code - 状态码
 * @param {*} data - 响应数据
 * @param {string} message - 响应消息
 * @returns {object} 统一格式的响应对象
 */
function createResponse(code = constants.RESPONSE_CODE.SUCCESS, data = null, message = '') {
  return {
    code,
    data,
    message: message || getDefaultMessage(code)
  };
}

/**
 * 获取默认响应消息
 * @param {number} code - 状态码
 * @returns {string} 默认消息
 */
function getDefaultMessage(code) {
  const messages = {
    [constants.RESPONSE_CODE.SUCCESS]: '操作成功',
    [constants.RESPONSE_CODE.PARAM_ERROR]: '参数错误',
    [constants.RESPONSE_CODE.UNAUTHORIZED]: '未授权',
    [constants.RESPONSE_CODE.NOT_FOUND]: '资源不存在',
    [constants.RESPONSE_CODE.SERVER_ERROR]: '服务器错误',
    [constants.RESPONSE_CODE.AI_SERVICE_ERROR]: 'AI服务异常'
  };
  return messages[code] || '未知错误';
}

/**
 * 参数校验
 * @param {object} params - 参数对象
 * @param {string[]} required - 必填字段列表
 * @returns {object} 校验结果 {valid: boolean, missing: string[]}
 */
function validateParams(params, required) {
  const missing = required.filter(key => {
    const value = params[key];
    return value === undefined || value === null || value === '';
  });
  
  return {
    valid: missing.length === 0,
    missing
  };
}

/**
 * 调用通义千问API - 优化版
 * @param {string} prompt - 提示词
 * @param {object} options - 可选参数
 * @returns {Promise<string>} API响应文本
 */
async function callQwenAPI(prompt, options = {}) {
  const { AI_CONFIG } = constants;
  const apiKey = process.env.DASHSCOPE_API_KEY;
  
  if (!apiKey) {
    throw new Error('DASHSCOPE_API_KEY not configured');
  }
  
  // 构建消息列表
  let messages = [];
  
  // 如果有预设的消息列表，使用它
  if (options.messages && Array.isArray(options.messages)) {
    messages = options.messages;
  } else {
    // 否则构建标准消息格式
    if (options.systemPrompt) {
      messages.push({ role: 'system', content: options.systemPrompt });
    }
    if (prompt) {
      messages.push({ role: 'user', content: prompt });
    }
  }
  
  // 确保至少有一条消息
  if (messages.length === 0) {
    messages.push({ role: 'user', content: 'Hello' });
  }
  
  const requestBody = {
    model: options.model || AI_CONFIG.MODEL,
    input: {
      messages: messages
    },
    parameters: {
      max_tokens: options.maxTokens || AI_CONFIG.MAX_TOKENS,
      temperature: options.temperature !== undefined ? options.temperature : AI_CONFIG.TEMPERATURE,
      top_p: options.topP || AI_CONFIG.TOP_P,
      result_format: 'message'
    }
  };
  
  // 添加可选参数
  if (options.enableSearch) {
    requestBody.parameters.enable_search = options.enableSearch;
  }
  
  try {
    const response = await fetch(AI_CONFIG.DASHSCOPE_API_URL, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(requestBody)
    });
    
    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`API request failed: ${response.status} - ${errorText}`);
    }
    
    const data = await response.json();
    
    // 处理不同格式的响应
    if (data.output) {
      // message格式
      if (data.output.choices && data.output.choices[0] && data.output.choices[0].message) {
        return data.output.choices[0].message.content;
      }
      // text格式（兼容旧版）
      if (data.output.text) {
        return data.output.text;
      }
    }
    
    throw new Error('Invalid API response format');
  } catch (error) {
    console.error('调用通义千问API失败:', error);
    throw error;
  }
}

/**
 * 生成缓存键
 * @param {string} type - 缓存类型
 * @param {string} key - 缓存键
 * @returns {string} 组合后的缓存键
 */
function generateCacheKey(type, key) {
  return `${type}:${key}`;
}

/**
 * 计算过期时间
 * @param {number} days - 天数
 * @returns {Date} 过期日期
 */
function calculateExpireTime(days) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return date;
}

/**
 * 安全地解析JSON
 * @param {string} jsonString - JSON字符串
 * @param {*} defaultValue - 解析失败时的默认值
 * @returns {*} 解析结果
 */
function safeJSONParse(jsonString, defaultValue = null) {
  try {
    return JSON.parse(jsonString);
  } catch (e) {
    return defaultValue;
  }
}

/**
 * 过滤敏感词
 * @param {string} text - 待过滤文本
 * @returns {string} 过滤后的文本
 */
function filterSensitiveWords(text) {
  if (!text || typeof text !== 'string') {
    return text;
  }
  
  // 基础敏感词列表
  const sensitiveWords = [
    '暴力', '色情', '赌博', '毒品', '反动',
    'terrorist', 'pornography', 'gambling', 'drugs',
    '赌博', '吸毒', '嫖娼'
  ];
  
  let filtered = text;
  sensitiveWords.forEach(word => {
    const regex = new RegExp(word, 'gi');
    filtered = filtered.replace(regex, '*'.repeat(word.length));
  });
  
  return filtered;
}

/**
 * 生成唯一ID
 * @returns {string} 唯一ID
 */
function generateUniqueId() {
  return Date.now().toString(36) + Math.random().toString(36).substr(2);
}

/**
 * 格式化日期
 * @param {Date} date - 日期对象
 * @param {string} format - 格式字符串
 * @returns {string} 格式化后的日期字符串
 */
function formatDate(date, format = 'YYYY-MM-DD HH:mm:ss') {
  const d = date || new Date();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const hour = String(d.getHours()).padStart(2, '0');
  const minute = String(d.getMinutes()).padStart(2, '0');
  const second = String(d.getSeconds()).padStart(2, '0');
  
  return format
    .replace('YYYY', year)
    .replace('MM', month)
    .replace('DD', day)
    .replace('HH', hour)
    .replace('mm', minute)
    .replace('ss', second);
}

/**
 * 延迟函数
 * @param {number} ms - 毫秒数
 * @returns {Promise<void>}
 */
function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * 重试函数
 * @param {Function} fn - 要执行的函数
 * @param {number} retries - 重试次数
 * @param {number} delay - 延迟时间（毫秒）
 * @returns {Promise<*>}
 */
async function retry(fn, retries = 3, delay = 1000) {
  try {
    return await fn();
  } catch (error) {
    if (retries <= 1) {
      throw error;
    }
    await sleep(delay);
    return retry(fn, retries - 1, delay);
  }
}

module.exports = {
  createResponse,
  validateParams,
  callQwenAPI,
  generateCacheKey,
  calculateExpireTime,
  safeJSONParse,
  filterSensitiveWords,
  generateUniqueId,
  formatDate,
  sleep,
  retry
};
