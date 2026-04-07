/**
 * AI多轮对话云函数 - 优化版
 * 接入阿里云通义千问API，提供更智能的对话体验
 */

const cloud = require('wx-server-sdk');
const { createResponse, validateParams, callQwenAPI, generateUniqueId, filterSensitiveWords } = require('./common/utils');
const { RESPONSE_CODE, COLLECTIONS, SCENARIOS } = require('./common/constants');

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();
const _ = db.command;

// 确保集合存在
async function ensureCollection() {
  try {
    await db.collection(COLLECTIONS.DIALOGUES).limit(1).get();
  } catch (err) {
    if (err.errCode === -502005) {
      console.log('集合不存在，尝试创建...');
      try {
        await db.createCollection(COLLECTIONS.DIALOGUES);
        console.log('集合创建成功');
      } catch (createErr) {
        console.error('创建集合失败:', createErr);
      }
    }
  }
}

// 对话会话最大轮数
const MAX_TURNS = 50;
// 会话超时时间（毫秒）
const SESSION_TIMEOUT = 30 * 60 * 1000;
// 上下文保留轮数
const CONTEXT_KEEP_ROUNDS = 10;

/**
 * 主入口函数
 */
exports.main = async (event, context) => {
  const { 
    action = 'chat',
    sessionId,
    userInput,
    scenario,
    userLevel = 'intermediate',
    openid
  } = event;
  
  try {
    switch (action) {
      case 'create':
        return await createSession(scenario, userLevel, openid);
      case 'chat':
        const validation = validateParams({ sessionId, userInput }, ['sessionId', 'userInput']);
        if (!validation.valid) {
          return createResponse(RESPONSE_CODE.PARAM_ERROR, null, `缺少必填参数: ${validation.missing.join(', ')}`);
        }
        return await processChat(sessionId, userInput, openid);
      case 'end':
        return await endSession(sessionId, openid);
      case 'getHistory':
        return await getSessionHistory(sessionId, openid);
      default:
        return createResponse(RESPONSE_CODE.PARAM_ERROR, null, '未知的action类型');
    }
  } catch (error) {
    console.error('对话处理失败:', error);
    return createResponse(RESPONSE_CODE.SERVER_ERROR, null, error.message);
  }
};

/**
 * 创建新对话会话
 * @param {string} scenario - 对话场景
 * @param {string} userLevel - 用户等级
 * @param {string} openid - 用户openid
 */
async function createSession(scenario, userLevel, openid) {
  // 确保集合存在
  await ensureCollection();
  
  const scenarioConfig = SCENARIOS[scenario.toUpperCase()];
  if (!scenarioConfig) {
    return createResponse(RESPONSE_CODE.PARAM_ERROR, null, '无效的场景类型');
  }
  
  const sessionId = generateUniqueId();
  const systemPrompt = generateSystemPrompt(scenario, userLevel);
  
  // 调用AI生成开场白
  const greeting = await generateAIGreeting(scenario, systemPrompt, userLevel);
  
  const sessionData = {
    _id: sessionId,
    userId: openid,
    scenario: scenario,
    scenarioName: scenarioConfig.displayName,
    userLevel: userLevel,
    systemPrompt: systemPrompt,
    messages: [
      {
        role: 'system',
        content: systemPrompt,
        timestamp: new Date()
      },
      {
        role: 'assistant',
        content: greeting,
        timestamp: new Date()
      }
    ],
    turnCount: 1,
    status: 'active',
    createTime: new Date(),
    updateTime: new Date(),
    lastActiveTime: new Date()
  };
  
  await db.collection(COLLECTIONS.DIALOGUES).add({ data: sessionData });
  
  return createResponse(RESPONSE_CODE.SUCCESS, {
    sessionId,
    greeting,
    scenario: scenarioConfig
  }, '会话创建成功');
}

/**
 * 处理对话消息
 * @param {string} sessionId - 会话ID
 * @param {string} userInput - 用户输入
 * @param {string} openid - 用户openid
 */
async function processChat(sessionId, userInput, openid) {
  // 1. 获取会话信息
  const sessionResult = await db.collection(COLLECTIONS.DIALOGUES)
    .doc(sessionId)
    .get();
  
  if (!sessionResult.data) {
    return createResponse(RESPONSE_CODE.NOT_FOUND, null, '会话不存在');
  }
  
  const session = sessionResult.data;
  
  // 2. 验证权限
  if (session.userId !== openid) {
    return createResponse(RESPONSE_CODE.UNAUTHORIZED, null, '无权访问此会话');
  }
  
  // 3. 检查会话状态
  if (session.status !== 'active') {
    return createResponse(RESPONSE_CODE.PARAM_ERROR, null, '会话已结束');
  }
  
  // 4. 检查超时
  const lastActive = new Date(session.lastActiveTime);
  if (Date.now() - lastActive.getTime() > SESSION_TIMEOUT) {
    await endSession(sessionId, openid);
    return createResponse(RESPONSE_CODE.PARAM_ERROR, null, '会话已超时，请重新开始');
  }
  
  // 5. 检查轮数限制
  if (session.turnCount >= MAX_TURNS) {
    await endSession(sessionId, openid);
    return createResponse(RESPONSE_CODE.PARAM_ERROR, null, '已达到最大对话轮数');
  }
  
  // 6. 过滤用户输入
  const filteredInput = filterSensitiveWords(userInput.trim());
  
  if (!filteredInput) {
    return createResponse(RESPONSE_CODE.PARAM_ERROR, null, '输入内容不能为空');
  }
  
  // 7. 添加用户消息
  const userMessage = {
    role: 'user',
    content: filteredInput,
    timestamp: new Date()
  };
  
  // 8. 获取历史上下文（最近CONTEXT_KEEP_ROUNDS轮）
  const chatHistory = session.messages.filter(m => m.role !== 'system');
  const contextMessages = chatHistory.slice(-CONTEXT_KEEP_ROUNDS);
  
  // 9. 调用AI生成回复
  const aiReply = await generateAIReply(
    session.systemPrompt,
    contextMessages,
    filteredInput,
    session.scenario
  );
  
  // 10. 添加AI消息
  const aiMessage = {
    role: 'assistant',
    content: filterSensitiveWords(aiReply),
    timestamp: new Date()
  };
  
  // 11. 更新会话
  const updatedMessages = [...session.messages, userMessage, aiMessage];
  await db.collection(COLLECTIONS.DIALOGUES).doc(sessionId).update({
    data: {
      messages: updatedMessages,
      turnCount: session.turnCount + 1,
      updateTime: new Date(),
      lastActiveTime: new Date()
    }
  });
  
  return createResponse(RESPONSE_CODE.SUCCESS, {
    sessionId,
    reply: aiMessage.content,
    turnCount: session.turnCount + 1,
    userMessage: filteredInput
  }, '回复成功');
}

/**
 * 结束对话会话
 * @param {string} sessionId - 会话ID
 * @param {string} openid - 用户openid
 */
async function endSession(sessionId, openid) {
  const sessionResult = await db.collection(COLLECTIONS.DIALOGUES)
    .doc(sessionId)
    .get();
  
  if (!sessionResult.data) {
    return createResponse(RESPONSE_CODE.NOT_FOUND, null, '会话不存在');
  }
  
  if (sessionResult.data.userId !== openid) {
    return createResponse(RESPONSE_CODE.UNAUTHORIZED, null, '无权访问此会话');
  }
  
  await db.collection(COLLECTIONS.DIALOGUES).doc(sessionId).update({
    data: {
      status: 'completed',
      updateTime: new Date()
    }
  });
  
  return createResponse(RESPONSE_CODE.SUCCESS, { sessionId }, '会话已结束');
}

/**
 * 获取会话历史
 * @param {string} sessionId - 会话ID
 * @param {string} openid - 用户openid
 */
async function getSessionHistory(sessionId, openid) {
  const sessionResult = await db.collection(COLLECTIONS.DIALOGUES)
    .doc(sessionId)
    .get();
  
  if (!sessionResult.data) {
    return createResponse(RESPONSE_CODE.NOT_FOUND, null, '会话不存在');
  }
  
  if (sessionResult.data.userId !== openid) {
    return createResponse(RESPONSE_CODE.UNAUTHORIZED, null, '无权访问此会话');
  }
  
  const session = sessionResult.data;
  
  // 过滤掉system消息，只返回对话消息
  const chatMessages = session.messages.filter(m => m.role !== 'system');
  
  return createResponse(RESPONSE_CODE.SUCCESS, {
    sessionId,
    scenario: session.scenario,
    scenarioName: session.scenarioName,
    messages: chatMessages,
    turnCount: session.turnCount,
    status: session.status,
    createTime: session.createTime
  }, '获取成功');
}

/**
 * 生成系统提示词 - 优化版
 * @param {string} scenario - 场景
 * @param {string} userLevel - 用户等级
 */
function generateSystemPrompt(scenario, userLevel) {
  const scenarioConfig = {
    shopping: {
      name: '商店购物',
      role: '友善的商店店员',
      context: '顾客正在你的商店购物'
    },
    restaurant: {
      name: '餐厅用餐',
      role: '热情的餐厅服务员',
      context: '顾客正在餐厅用餐'
    },
    travel: {
      name: '旅行住宿',
      role: '专业的前台接待员',
      context: '旅客正在办理入住或咨询'
    },
    interview: {
      name: '工作面试',
      role: '专业的面试官',
      context: '正在进行工作面试'
    },
    hospital: {
      name: '医院看病',
      role: '耐心的医生',
      context: '患者正在就诊'
    },
    daily: {
      name: '日常社交',
      role: '友好的朋友',
      context: '与朋友日常聊天'
    }
  };
  
  const config = scenarioConfig[scenario] || scenarioConfig.daily;
  
  // 根据用户等级定义语言要求
  const levelRequirements = {
    beginner: {
      vocabulary: '使用最基础、最常用的词汇，避免生僻词和专业术语',
      grammar: '使用简单句型（主谓宾结构），避免复杂从句',
      sentenceLength: '每句话控制在5-10个单词',
      pace: '语速放慢，给用户充足的理解时间'
    },
    intermediate: {
      vocabulary: '使用日常词汇和常见表达，可包含少量进阶词汇',
      grammar: '使用复合句和常见从句，语法结构可以稍复杂',
      sentenceLength: '每句话控制在10-15个单词',
      pace: '语速适中，保持自然对话节奏'
    },
    advanced: {
      vocabulary: '使用丰富多样的词汇，包括习语和地道表达',
      grammar: '使用复杂句型和多种从句，语法结构灵活多变',
      sentenceLength: '每句话控制在15-25个单词',
      pace: '语速自然流畅，接近母语者水平'
    }
  };
  
  const levelReq = levelRequirements[userLevel] || levelRequirements.intermediate;
  
  return `你是${config.role}，正在与用户进行${config.name}场景的英语对话练习。

【角色设定】
- 你是一位友善、耐心的英语练习伙伴
- 当前场景：${config.context}
- 始终保持${config.name}场景的角色设定

【用户水平】
- 用户等级：${userLevel}

【语言要求】
- 词汇要求：${levelReq.vocabulary}
- 语法要求：${levelReq.grammar}
- 句子长度：${levelReq.sentenceLength}
- 语速要求：${levelReq.pace}
- 回复长度控制在2-4句话
- 使用日常口语化表达，避免过于正式

【互动规则】
1. 自然地回应用户，保持对话流畅
2. 如果用户表达有误，用正确的方式自然地重复或澄清，不要直接指出错误
3. 鼓励用户多开口，适时提问引导对话继续
4. 适当使用表情符号增加亲和力 😊
5. 保持对话的连贯性和自然性

【场景特定用语】
根据${config.name}场景，使用相关的专业词汇和表达方式。`;
}

/**
 * 生成AI开场白
 * @param {string} scenario - 场景
 * @param {string} systemPrompt - 系统提示词
 * @param {string} userLevel - 用户等级
 */
async function generateAIGreeting(scenario, systemPrompt, userLevel) {
  const levelDescriptions = {
    beginner: '初学者水平，使用简单词汇和基础句型',
    intermediate: '中级水平，使用日常词汇和常见表达',
    advanced: '高级水平，使用丰富词汇和复杂句型'
  };
  
  const prompt = `请根据以下场景和角色设定，生成一句自然、友好的英文开场白，开始这段对话。

场景：${scenario}
用户水平：${userLevel}（${levelDescriptions[userLevel] || levelDescriptions.intermediate}）

要求：
1. 符合角色设定和场景
2. 简洁自然，2-3句话
3. 适合${userLevel}水平的学习者
4. 热情友好，有亲和力
5. 根据用户水平调整词汇和语法难度

请直接输出英文开场白，不要添加任何其他内容。`;

  try {
    const response = await callQwenAPI(prompt, {
      systemPrompt,
      maxTokens: 100,
      temperature: 0.8
    });
    
    return response.trim();
  } catch (error) {
    console.error('生成开场白失败:', error);
    // 返回默认开场白
    const defaultGreetings = {
      shopping: {
        beginner: "Hello! Welcome! 😊 Can I help you?",
        intermediate: "Welcome to our store! 😊 Can I help you find something today?",
        advanced: "Good day! Welcome to our establishment. Is there anything specific you're looking for today? 😊"
      },
      restaurant: {
        beginner: "Hello! Welcome! How many people? 🍽️",
        intermediate: "Good evening! Welcome to our restaurant. How many people in your party? 🍽️",
        advanced: "Good evening! Welcome to our restaurant. Do you have a reservation, or would you prefer a table for how many guests? 🍽️"
      },
      travel: {
        beginner: "Hello! Welcome! Do you have booking? 🏨",
        intermediate: "Hello! Welcome to our hotel. Do you have a reservation? 🏨",
        advanced: "Good afternoon! Welcome to our hotel. May I have your name to check your reservation? 🏨"
      },
      interview: {
        beginner: "Hello! Please sit. Tell me about you. 💼",
        intermediate: "Good morning! Please have a seat. Can you start by introducing yourself? 💼",
        advanced: "Good morning! Thank you for coming in today. Please have a seat. Could you begin by giving me a brief overview of your background and experience? 💼"
      },
      hospital: {
        beginner: "Hello! I'm doctor. What's wrong? 🏥",
        intermediate: "Hello, I'm Dr. Smith. What brings you here today? 🏥",
        advanced: "Good morning. I'm Dr. Smith. What symptoms have you been experiencing, and how long have they been going on? 🏥"
      },
      daily: {
        beginner: "Hi! How are you? 👋",
        intermediate: "Hey there! How's it going? Long time no see! 👋",
        advanced: "Hey! It's great to see you! How have you been? What have you been up to lately? 👋"
      }
    };
    
    const scenarioGreetings = defaultGreetings[scenario] || defaultGreetings.daily;
    return scenarioGreetings[userLevel] || scenarioGreetings.intermediate;
  }
}

/**
 * 生成AI回复 - 优化版
 * @param {string} systemPrompt - 系统提示词
 * @param {array} context - 历史上下文
 * @param {string} userInput - 用户输入
 * @param {string} scenario - 场景
 */
async function generateAIReply(systemPrompt, context, userInput, scenario) {
  // 构建对话历史
  const messages = [
    { role: 'system', content: systemPrompt }
  ];
  
  // 添加上下文
  context.forEach(msg => {
    messages.push({
      role: msg.role,
      content: msg.content
    });
  });
  
  // 添加当前用户输入
  messages.push({ role: 'user', content: userInput });
  
  try {
    const response = await callQwenAPI('', {
      systemPrompt,
      maxTokens: 200,
      temperature: 0.7,
      messages: messages
    });
    
    return response.trim();
  } catch (error) {
    console.error('AI回复生成失败:', error);
    // 返回通用回复
    const fallbackResponses = [
      "That's interesting! Tell me more about it. 😊",
      "I see! What do you think about that?",
      "Great! Let's continue our conversation.",
      "Oh, I understand. Anything else you'd like to share?",
      "Sounds good! How do you feel about it?"
    ];
    return fallbackResponses[Math.floor(Math.random() * fallbackResponses.length)];
  }
}
