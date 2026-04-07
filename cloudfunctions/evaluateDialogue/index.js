/**
 * 对话评价云函数 - 优化版
 * 接入阿里云通义千问API，提供专业的对话评价和反馈
 */

const cloud = require('wx-server-sdk');
const { createResponse, validateParams, callQwenAPI, safeJSONParse, filterSensitiveWords } = require('./common/utils');
const { RESPONSE_CODE, COLLECTIONS } = require('./common/constants');

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();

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

/**
 * 主入口函数
 */
exports.main = async (event, context) => {
  const { sessionId, openid } = event;
  
  // 参数校验
  const validation = validateParams({ sessionId }, ['sessionId']);
  if (!validation.valid) {
    return createResponse(RESPONSE_CODE.PARAM_ERROR, null, `缺少必填参数: ${validation.missing.join(', ')}`);
  }
  
  try {
    // 确保集合存在
    await ensureCollection();
    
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
    
    // 3. 获取对话历史（排除system消息）
    const chatMessages = session.messages.filter(m => m.role !== 'system');
    
    if (chatMessages.length < 2) {
      return createResponse(RESPONSE_CODE.PARAM_ERROR, null, '对话轮数不足，无法评价');
    }
    
    // 4. 调用AI进行评价
    const evaluation = await evaluateWithAI(chatMessages, session.scenario);
    
    // 5. 更新会话评价
    await db.collection(COLLECTIONS.DIALOGUES).doc(sessionId).update({
      data: {
        score: evaluation.totalScore,
        evaluation: evaluation,
        status: 'completed',
        updateTime: new Date()
      }
    });
    
    return createResponse(RESPONSE_CODE.SUCCESS, evaluation, '评价完成');
    
  } catch (error) {
    console.error('对话评价失败:', error);
    // 返回基础评价
    const fallbackEvaluation = generateFallbackEvaluation();
    return createResponse(RESPONSE_CODE.SUCCESS, fallbackEvaluation, '使用基础评价');
  }
};

/**
 * 调用AI进行对话评价 - 优化版
 * @param {array} messages - 对话消息
 * @param {string} scenario - 场景
 */
async function evaluateWithAI(messages, scenario) {
  const scenarioNames = {
    shopping: '商店购物',
    restaurant: '餐厅用餐',
    travel: '旅行住宿',
    interview: '工作面试',
    hospital: '医院看病',
    daily: '日常社交'
  };

  // 构建对话记录文本
  const dialogueText = messages.map(m => {
    const role = m.role === 'user' ? '学习者' : 'AI伙伴';
    return `${role}: ${m.content}`;
  }).join('\n');

  const systemPrompt = `你是一位资深的英语教育专家和语言评估师，擅长评估学生的英语口语表达能力。请客观、公正、详细地评价对话表现，并提供建设性的改进建议。`;

  const prompt = `请对以下英语对话进行专业评价（总分100分）：

【对话信息】
- 对话场景：${scenarioNames[scenario] || '日常对话'}
- 对话轮数：${Math.floor(messages.length / 2)}轮

【对话记录】
${dialogueText}

【评价维度】
请从以下四个维度进行详细评分和评价（每个维度25分）：

1. 词汇使用（25分）
   - 评估：用词准确性、丰富度、适当性
   - 关注：是否使用了场景相关的专业词汇

2. 语法正确性（25分）
   - 评估：语法错误数量和严重程度
   - 关注：时态、语态、句型结构的正确使用

3. 表达流利度（25分）
   - 评估：对话流畅程度、连贯性、自然度
   - 关注：是否能够顺畅地表达意思

4. 场景适配度（25分）
   - 评估：是否符合场景主题和语境
   - 关注：是否使用了恰当的礼貌用语和表达方式

【输出要求】
请严格按照以下JSON格式输出，不要包含任何其他文本：
{
  "totalScore": 总分（0-100）,
  "grade": "等级（A+/A/B+/B/C+/C/D）",
  "dimensions": [
    {
      "name": "词汇使用",
      "score": 分数（0-25）,
      "percentage": "百分比",
      "comment": "详细评价（2-3句话）",
      "highlights": ["亮点1", "亮点2"],
      "suggestions": ["改进建议1", "改进建议2"]
    },
    {
      "name": "语法正确性",
      "score": 分数（0-25）,
      "percentage": "百分比",
      "comment": "详细评价（2-3句话）",
      "highlights": ["亮点1", "亮点2"],
      "suggestions": ["改进建议1", "改进建议2"]
    },
    {
      "name": "表达流利度",
      "score": 分数（0-25）,
      "percentage": "百分比",
      "comment": "详细评价（2-3句话）",
      "highlights": ["亮点1", "亮点2"],
      "suggestions": ["改进建议1", "改进建议2"]
    },
    {
      "name": "场景适配度",
      "score": 分数（0-25）,
      "percentage": "百分比",
      "comment": "详细评价（2-3句话）",
      "highlights": ["亮点1", "亮点2"],
      "suggestions": ["改进建议1", "改进建议2"]
    }
  ],
  "overall": {
    "strengths": ["整体优点1", "整体优点2", "整体优点3"],
    "improvements": ["需要改进1", "需要改进2", "需要改进3"],
    "summary": "总体评价（3-4句话，包括主要表现和整体建议）"
  },
  "recommendations": {
    "immediate": ["即时改进建议1", "即时改进建议2"],
    "shortTerm": ["短期学习目标1", "短期学习目标2"],
    "longTerm": ["长期提升方向1", "长期提升方向2"]
  },
  "encouragement": "鼓励性的话语，激励学习者继续努力"
}`;

  const response = await callQwenAPI(prompt, {
    systemPrompt,
    maxTokens: 2000,
    temperature: 0.5
  });
  
  // 解析JSON响应
  const parsed = safeJSONParse(response);
  if (parsed && parsed.totalScore !== undefined) {
    // 过滤敏感词
    return filterEvaluationContent(parsed);
  }
  
  // 尝试从文本中提取JSON
  const jsonMatch = response.match(/\{[\s\S]*\}/);
  if (jsonMatch) {
    const extracted = safeJSONParse(jsonMatch[0]);
    if (extracted && extracted.totalScore !== undefined) {
      return filterEvaluationContent(extracted);
    }
  }
  
  throw new Error('无法解析AI评价响应');
}

/**
 * 过滤评价内容中的敏感词
 * @param {object} evaluation - 评价对象
 */
function filterEvaluationContent(evaluation) {
  const filterString = (str) => {
    if (typeof str !== 'string') return str;
    return filterSensitiveWords(str);
  };
  
  const filterArray = (arr) => {
    if (!Array.isArray(arr)) return arr;
    return arr.map(item => filterString(item));
  };
  
  const filterObject = (obj) => {
    if (typeof obj !== 'object' || obj === null) return obj;
    const result = {};
    for (const [key, value] of Object.entries(obj)) {
      if (typeof value === 'string') {
        result[key] = filterString(value);
      } else if (Array.isArray(value)) {
        result[key] = filterArray(value);
      } else if (typeof value === 'object') {
        result[key] = filterObject(value);
      } else {
        result[key] = value;
      }
    }
    return result;
  };
  
  return filterObject(evaluation);
}

/**
 * 生成基础评价（降级方案）
 */
function generateFallbackEvaluation() {
  return {
    totalScore: 75,
    grade: 'B',
    dimensions: [
      {
        name: '词汇使用',
        score: 19,
        percentage: '76%',
        comment: '词汇使用基本准确，但可以更加丰富多样。尝试使用更多同义词和场景相关词汇。',
        highlights: ['用词基本准确', '能够表达主要意思'],
        suggestions: ['多积累同义词和近义词', '学习更多场景专业词汇']
      },
      {
        name: '语法正确性',
        score: 19,
        percentage: '76%',
        comment: '语法基本正确，偶有小错误。注意时态和主谓一致的使用。',
        highlights: ['基础语法掌握较好', '句型结构基本正确'],
        suggestions: ['注意时态一致性', '检查主谓一致', '多练习复合句']
      },
      {
        name: '表达流利度',
        score: 18,
        percentage: '72%',
        comment: '表达较为流畅，但可以有更多连贯性。适当增加连接词的使用。',
        highlights: ['能够完成对话', '表达较为自然'],
        suggestions: ['多进行口语练习', '学习连接词的使用', '提高反应速度']
      },
      {
        name: '场景适配度',
        score: 19,
        percentage: '76%',
        comment: '较好地适应了对话场景，使用了恰当的表达方式。',
        highlights: ['场景理解正确', '用语较为得体'],
        suggestions: ['了解更多场景用语', '学习文化背景知识', '注意礼貌用语']
      }
    ],
    overall: {
      strengths: [
        '敢于开口表达，积极参与对话',
        '基本能够传达意思，达到沟通目的',
        '对话参与度较高，态度认真'
      ],
      improvements: [
        '词汇量有待扩充，需要积累更多表达',
        '语法需要更加准确，减少小错误',
        '表达可以更加流利自然'
      ],
      summary: '整体表现良好，具备一定的英语交流能力。在对话中能够基本表达自己的想法，但仍有提升空间。建议继续加强词汇积累和语法练习，多进行口语实践，提高表达流利度。'
    },
    recommendations: {
      immediate: [
        '复习本次对话中的生词和表达',
        '整理语法错误，针对性练习'
      ],
      shortTerm: [
        '每天学习10个新单词及其用法',
        '进行更多情景对话练习',
        '观看英语情景剧，学习地道表达'
      ],
      longTerm: [
        '建立个人词汇本，定期复习',
        '参加英语角或语言交换活动',
        '尝试用英语描述日常生活'
      ]
    },
    encouragement: '你的努力值得肯定！每一次对话都是进步的机会，继续加油，你会越来越棒的！💪'
  };
}
