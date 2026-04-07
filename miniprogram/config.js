/**
 * 全局配置文件
 * 基于技术架构文档设计
 */

const config = {
  // 版本信息
  version: '2.0.0',
  buildDate: '2026-03-04',
  
  // AI服务配置
  ai: {
    // 通义千问配置
    model: 'qwen-plus',
    maxTokens: 500,
    temperature: 0.7,
    topP: 0.95,
    // API超时时间（毫秒）
    timeout: 10000,
    // 重试次数
    retryCount: 3,
    // 缓存过期时间（天）
    cacheExpireDays: 7
  },
  
  // SRS算法默认参数（SuperMemo-2）
  srs: {
    // 简易度因子初始值
    defaultEF: 2.5,
    // 简易度因子最小值
    minEF: 1.3,
    // 简易度因子最大值
    maxEF: 2.5,
    // 掌握程度阈值
    masteryThreshold: 4,
    // 最大复习间隔（天）
    maxInterval: 365
  },
  
  // 学习默认配置
  learning: {
    // 每日默认学习目标
    defaultDailyGoal: 20,
    // 默认学习时长（分钟）
    defaultDailyDuration: 30,
    // 默认学习等级
    defaultLevel: 'intermediate',
    // 默认语种
    defaultLanguage: 'en',
    // 最大对话轮数
    maxDialogueTurns: 50,
    // 对话超时时间（毫秒）
    dialogueTimeout: 30 * 60 * 1000,
    // 默认发音口音
    defaultAccent: 'us',
    // 自动播放发音
    autoPlaySound: true,
    // 显示音标
    showPhonetic: true
  },
  
  // 语音服务配置
  voice: {
    // 默认语速
    defaultSpeed: 0,
    // 语速选项
    speedOptions: [
      { value: -2, label: '0.5x' },
      { value: -1, label: '0.8x' },
      { value: 0, label: '1.0x' },
      { value: 1, label: '1.2x' }
    ],
    // 音色类型
    voiceTypes: [
      { value: 0, label: '亲和女声', language: 'zh' },
      { value: 1, label: '亲和男声', language: 'zh' },
      { value: 2, label: '成熟男声', language: 'zh' },
      { value: 4, label: '温暖女声', language: 'zh' },
      { value: 1001, label: '美语女声', language: 'en' },
      { value: 1002, label: '美语男声', language: 'en' },
      { value: 1003, label: '英语女声', language: 'en' },
      { value: 1004, label: '英语男声', language: 'en' }
    ]
  },
  
  // 对话场景配置
  scenarios: {
    shopping: {
      name: 'shopping',
      displayName: '购物场景',
      icon: '🛍️',
      difficulty: 'beginner',
      description: '在商店购物，与店员交流'
    },
    restaurant: {
      name: 'restaurant',
      displayName: '餐厅场景',
      icon: '🍽️',
      difficulty: 'beginner',
      description: '在餐厅点餐，与服务员对话'
    },
    travel: {
      name: 'travel',
      displayName: '旅行场景',
      icon: '✈️',
      difficulty: 'intermediate',
      description: '旅行中的各种场景对话'
    },
    interview: {
      name: 'interview',
      displayName: '面试场景',
      icon: '💼',
      difficulty: 'advanced',
      description: '工作面试场景对话'
    },
    hospital: {
      name: 'hospital',
      displayName: '看病场景',
      icon: '🏥',
      difficulty: 'intermediate',
      description: '医院看病场景对话'
    },
    daily: {
      name: 'daily',
      displayName: '日常场景',
      icon: '💬',
      difficulty: 'beginner',
      description: '日常社交对话练习'
    }
  },
  

  
  // 缓存配置
  cache: {
    // AI生成例句缓存时间（天）
    exampleExpireDays: 7,
    // 对话历史缓存时间（天）
    dialogueExpireDays: 30,
    // 学习记录缓存时间（天）
    recordExpireDays: 365
  },
  
  // 性能配置
  performance: {
    // 页面加载超时（毫秒）
    pageLoadTimeout: 2000,
    // API响应超时（毫秒）
    apiTimeout: 3000,
    // AI例句生成超时（毫秒）
    aiGenerateTimeout: 5000,
    // 对话响应超时（毫秒）
    chatTimeout: 3000
  },
  
  // 存储键名配置
  storageKeys: {
    WORDBOOKS: 'wordbooks',
    WORDS: 'words',
    LEARNING_RECORDS: 'learningRecords',
    AI_RECORDS: 'aiRecords',
    DIALOGUE_HISTORY: 'dialogueHistory',
    SETTINGS: 'settings',
    USER_INFO: 'userInfo',
    LAST_LOGIN_DATE: 'lastLoginDate',
    FAVORITE_SENTENCES: 'favoriteSentences',
    STUDY_PLANS: 'studyPlans'
  },
  
  // 云函数名称配置
  cloudFunctions: {
    GENERATE_EXAMPLES: 'generateExamples',
    CHAT_WITH_AI: 'chatWithAI',
    SPEECH_TO_TEXT: 'speechToText',
    TEXT_TO_SPEECH: 'textToSpeech',
    EVALUATE_DIALOGUE: 'evaluateDialogue'
  },
  
  // 数据库集合名配置
  collections: {
    USERS: 'users',
    WORDS: 'words',
    LEARNING_RECORDS: 'learning_records',
    DIALOGUES: 'dialogues',
    AI_CACHE: 'ai_cache'
  },
  
  // 响应状态码
  responseCode: {
    SUCCESS: 0,
    PARAM_ERROR: 400,
    UNAUTHORIZED: 401,
    NOT_FOUND: 404,
    SERVER_ERROR: 500,
    AI_SERVICE_ERROR: 501
  }
};

// 导出配置
module.exports = config;
