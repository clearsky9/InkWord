/**
 * 生成AI例句云函数 - 优化版
 * 接入阿里云通义千问API，提供高质量的上下文例句
 */

const cloud = require('wx-server-sdk');
const { createResponse, validateParams, callQwenAPI, safeJSONParse, filterSensitiveWords } = require('./common/utils');
const { RESPONSE_CODE, COLLECTIONS, CACHE_EXPIRE_DAYS } = require('./common/constants');

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();

// 确保集合存在
async function ensureCollection() {
  try {
    await db.collection(COLLECTIONS.AI_CACHE).limit(1).get();
  } catch (err) {
    if (err.errCode === -502005) {
      console.log('集合不存在，尝试创建...');
      try {
        await db.createCollection(COLLECTIONS.AI_CACHE);
        console.log('集合创建成功');
      } catch (createErr) {
        console.error('创建集合失败:', createErr);
      }
    }
  }
}

/**
 * 主入口函数
 * @param {object} event - 调用参数
 * @param {object} context - 上下文
 */
exports.main = async (event, context) => {
  const { word, meaning, level = 'intermediate', count = 3 } = event;
  
  // 参数校验
  const validation = validateParams({ word, meaning }, ['word', 'meaning']);
  if (!validation.valid) {
    return createResponse(RESPONSE_CODE.PARAM_ERROR, null, `缺少必填参数: ${validation.missing.join(', ')}`);
  }
  
  // 限制count范围
  const validCount = Math.min(Math.max(count, 1), 5);
  
  try {
    // 确保集合存在
    await ensureCollection();
    
    // 1. 先查询缓存
    const cacheKey = `${word}_${meaning}_${level}_${validCount}`;
    const cachedResult = await getCachedExamples(cacheKey);
    if (cachedResult) {
      console.log('缓存命中:', cacheKey);
      return createResponse(RESPONSE_CODE.SUCCESS, cachedResult, '从缓存获取成功');
    }
    
    // 2. 调用AI生成例句
    const examples = await generateExamplesWithAI(word, meaning, level, validCount);
    
    // 3. 过滤敏感词
    const filteredExamples = examples.map(ex => ({
      ...ex,
      sentence: filterSensitiveWords(ex.sentence),
      translation: filterSensitiveWords(ex.translation)
    }));
    
    // 4. 保存到缓存
    await cacheExamples(cacheKey, filteredExamples);
    
    return createResponse(RESPONSE_CODE.SUCCESS, { examples: filteredExamples }, '生成成功');
    
  } catch (error) {
    console.error('生成例句失败:', error);
    // 返回降级方案：预设例句
    const fallbackExamples = generateFallbackExamples(word, meaning, validCount);
    return createResponse(RESPONSE_CODE.SUCCESS, { examples: fallbackExamples }, '使用预设例句');
  }
};

/**
 * 从缓存获取例句
 * @param {string} key - 缓存键
 */
async function getCachedExamples(key) {
  try {
    const result = await db.collection(COLLECTIONS.AI_CACHE)
      .where({
        type: 'example',
        key: key,
        expireTime: db.command.gt(new Date())
      })
      .limit(1)
      .get();
    
    if (result.data && result.data.length > 0) {
      return result.data[0].content;
    }
    return null;
  } catch (error) {
    console.error('查询缓存失败:', error);
    return null;
  }
}

/**
 * 缓存例句到数据库
 * @param {string} key - 缓存键
 * @param {array} examples - 例句数组
 */
async function cacheExamples(key, examples) {
  try {
    const expireTime = new Date();
    expireTime.setDate(expireTime.getDate() + CACHE_EXPIRE_DAYS);
    
    await db.collection(COLLECTIONS.AI_CACHE).add({
      data: {
        type: 'example',
        key: key,
        content: { examples },
        expireTime: expireTime,
        createTime: new Date()
      }
    });
  } catch (error) {
    console.error('缓存例句失败:', error);
  }
}

/**
 * 调用AI生成例句 - 优化版
 * @param {string} word - 单词
 * @param {string} meaning - 释义
 * @param {string} level - 用户水平
 * @param {number} count - 生成数量
 */
async function generateExamplesWithAI(word, meaning, level, count) {
  const systemPrompt = `你是一位资深的英语教育专家和语言学家，擅长根据单词生成地道、实用的例句。请严格按照JSON格式输出。`;
  
  const levelRequirements = {
    beginner: {
      sentenceLength: '8-12个单词',
      grammar: '使用简单句型（主谓宾结构）',
      vocabulary: '使用基础词汇，避免生僻词'
    },
    intermediate: {
      sentenceLength: '12-18个单词',
      grammar: '使用复合句和常见从句',
      vocabulary: '使用日常词汇和少量进阶词汇'
    },
    advanced: {
      sentenceLength: '15-25个单词',
      grammar: '使用复杂句型和多种从句',
      vocabulary: '使用丰富多样的词汇表达'
    }
  };
  
  const req = levelRequirements[level] || levelRequirements.intermediate;
  
  const prompt = `请根据以下单词生成${count}个高质量的英文例句：

【单词信息】
- 单词：${word}
- 释义：${meaning}
- 用户水平：${level}

【例句要求】
1. 每个例句必须包含目标单词"${word}"
2. 语法正确、语义通顺、地道自然
3. 例句长度：${req.sentenceLength}
4. 语法难度：${req.grammar}
5. 词汇要求：${req.vocabulary}
6. 提供准确的中文翻译
7. 标注目标单词在句中的词性
8. 标注例句难度等级
9. 提供该例句的实用场景说明

【输出格式】
请严格按照以下JSON格式输出，不要包含任何其他文本：
{
  "examples": [
    {
      "sentence": "英文例句（必须包含${word}）",
      "translation": "中文翻译",
      "partOfSpeech": "词性（如：noun, verb, adjective等）",
      "difficulty": "难度等级（beginner/intermediate/advanced）",
      "context": "使用场景说明（1-2句话）",
      "highlight": "${word}"
    }
  ]
}`;

  const response = await callQwenAPI(prompt, {
    systemPrompt,
    maxTokens: 1000,
    temperature: 0.7
  });
  
  // 解析JSON响应
  const parsed = safeJSONParse(response);
  if (parsed && parsed.examples && Array.isArray(parsed.examples)) {
    // 验证例句是否包含目标单词
    const validExamples = parsed.examples.filter(ex => 
      ex.sentence && ex.sentence.toLowerCase().includes(word.toLowerCase())
    );
    
    if (validExamples.length >= Math.ceil(count / 2)) {
      return validExamples.slice(0, count);
    }
  }
  
  // 尝试从文本中提取JSON
  const jsonMatch = response.match(/\{[\s\S]*\}/);
  if (jsonMatch) {
    const extracted = safeJSONParse(jsonMatch[0]);
    if (extracted && extracted.examples) {
      const validExamples = extracted.examples.filter(ex => 
        ex.sentence && ex.sentence.toLowerCase().includes(word.toLowerCase())
      );
      if (validExamples.length > 0) {
        return validExamples.slice(0, count);
      }
    }
  }
  
  throw new Error('无法解析AI响应或例句格式不正确');
}

/**
 * 生成预设例句（降级方案）
 * @param {string} word - 单词
 * @param {string} meaning - 释义
 * @param {number} count - 数量
 */
function generateFallbackExamples(word, meaning, count) {
  const templates = [
    {
      sentence: `I learned that "${word}" means "${meaning}" in Chinese.`,
      translation: `我学会了"${word}"在中文里是"${meaning}"的意思。`,
      partOfSpeech: 'varies',
      difficulty: 'beginner',
      context: '学习新单词时的基础表达',
      highlight: word
    },
    {
      sentence: `Can you use "${word}" in a sentence for me?`,
      translation: `你能用"${word}"给我造个句吗？`,
      partOfSpeech: 'varies',
      difficulty: 'beginner',
      context: '请求他人帮助理解单词用法',
      highlight: word
    },
    {
      sentence: `The word "${word}" is commonly used in everyday English.`,
      translation: `"${word}"这个词在日常英语中很常用。`,
      partOfSpeech: 'varies',
      difficulty: 'intermediate',
      context: '讨论单词的使用频率',
      highlight: word
    },
    {
      sentence: `Understanding "${word}" is essential for improving your vocabulary.`,
      translation: `理解"${word}"对提高词汇量很重要。`,
      partOfSpeech: 'varies',
      difficulty: 'intermediate',
      context: '强调某个单词的重要性',
      highlight: word
    },
    {
      sentence: `Many English learners find "${word}" challenging at first.`,
      translation: `许多英语学习者一开始觉得"${word}"有挑战性。`,
      partOfSpeech: 'varies',
      difficulty: 'advanced',
      context: '讨论学习难点',
      highlight: word
    }
  ];
  
  return templates.slice(0, count).map(template => ({
    ...template,
    sentence: template.sentence.replace(new RegExp(word, 'gi'), word)
  }));
}
