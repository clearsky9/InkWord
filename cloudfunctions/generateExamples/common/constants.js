/**
 * 常量定义
 */

// AI 服务配置
const AI_CONFIG = {
  DASHSCOPE_API_URL: 'https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions',
  MODEL: 'qwen3.5-flash',
  MAX_TOKENS: 500,
  TEMPERATURE: 0.7,
  TOP_P: 0.95,
  API_KEY: process.env.DASHSCOPE_API_KEY || 'sk-7c12fb8b75bf41b686f82103ab789d70'
};

// 腾讯云语音服务配置
const TENCENT_CONFIG = {
  TTS_URL: 'https://tts.tencentcloudapi.com',
  ASR_URL: 'https://asr.tencentcloudapi.com',
  REGION: 'ap-guangzhou'
};

// 数据库集合名
const COLLECTIONS = {
  USERS: 'users',
  WORDS: 'words',
  LEARNING_RECORDS: 'learning_records',
  DIALOGUES: 'dialogues',
  AI_CACHE: 'ai_cache'
};

// 响应状态码
const RESPONSE_CODE = {
  SUCCESS: 0,
  PARAM_ERROR: 400,
  UNAUTHORIZED: 401,
  NOT_FOUND: 404,
  SERVER_ERROR: 500,
  AI_SERVICE_ERROR: 501
};

// 对话场景定义
const SCENARIOS = {
  SHOPPING: { name: 'shopping', displayName: '购物场景', difficulty: 'beginner' },
  RESTAURANT: { name: 'restaurant', displayName: '餐厅场景', difficulty: 'beginner' },
  TRAVEL: { name: 'travel', displayName: '旅行场景', difficulty: 'intermediate' },
  INTERVIEW: { name: 'interview', displayName: '面试场景', difficulty: 'advanced' },
  HOSPITAL: { name: 'hospital', displayName: '看病场景', difficulty: 'intermediate' },
  DAILY: { name: 'daily', displayName: '日常场景', difficulty: 'beginner' }
};

// 缓存过期时间（天）
const CACHE_EXPIRE_DAYS = 7;

module.exports = {
  AI_CONFIG,
  TENCENT_CONFIG,
  COLLECTIONS,
  RESPONSE_CODE,
  SCENARIOS,
  CACHE_EXPIRE_DAYS
};
