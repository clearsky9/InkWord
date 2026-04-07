const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()
const _ = db.command

const RESPONSE_CODE = {
  SUCCESS: 0,
  PARAM_ERROR: 400,
  NOT_FOUND: 404,
  SERVER_ERROR: 500
}

function createResponse(code, data, message) {
  return {
    code: code,
    data: data || null,
    message: message || ''
  }
}

/**
 * 主入口函数
 */
exports.main = async (event, context) => {
  const { action, wordBookId, words, overwrite = false, wordId, updates, limit, date } = event;
  const wxContext = cloud.getWXContext();
  const openid = wxContext.OPENID;
  
  try {
    switch (action) {
      case 'import':
        return await importWords(wordBookId, words, overwrite);
      case 'getWordBooks':
        return await getWordBooks();
      case 'getWords':
        return await getWords(wordBookId);
      case 'clearWordBook':
        return await clearWordBook(wordBookId);
      case 'updateWord':
        return await updateWord(wordId, updates);
      case 'getNewWords':
        return await getNewWords(wordBookId, limit);
      case 'getWordsForReview':
        return await getWordsForReview(wordBookId);
      case 'getTodayRecord':
        return await getTodayRecord(openid, date);
      case 'updateTodayRecord':
        return await updateTodayRecord(openid, date, updates);
      default:
        return createResponse(RESPONSE_CODE.PARAM_ERROR, null, '未知的action类型');
    }
  } catch (error) {
    console.error('单词管理失败:', error);
    return createResponse(RESPONSE_CODE.SERVER_ERROR, null, error.message);
  }
}

/**
 * 导入单词
 */
async function importWords(wordBookId, words, overwrite) {
  if (!wordBookId || !words || !Array.isArray(words)) {
    return createResponse(RESPONSE_CODE.PARAM_ERROR, null, '缺少必填参数');
  }

  // 如果需要覆盖，先清空
  if (overwrite) {
    await clearWordBook(wordBookId, true);
  }

  // 转换单词格式并添加时间戳
  const now = new Date();
  const processedWords = words.map(word => ({
    ...word,
    wordBookId: wordBookId,
    createTime: now,
    updateTime: now,
    reviewCount: 0,
    correctCount: 0,
    masterLevel: 0,
    nextReviewTime: now
  }));

  // 批量插入单词（每次最多20条）
  const batchSize = 20;
  let importedCount = 0;

  for (let i = 0; i < processedWords.length; i += batchSize) {
    const batch = processedWords.slice(i, i + batchSize);
    
    const promises = batch.map(word => 
      db.collection('words').add({ data: word })
    );
    
    await Promise.all(promises);
    importedCount += batch.length;
  }

  // 更新或创建单词本信息
  const wordBookInfo = {
    name: wordBookId,
    totalWords: processedWords.length,
    importTime: now,
    updateTime: now
  };

  const existingWordBook = await db.collection('word_books').where({
    name: wordBookId
  }).get();

  if (existingWordBook.data.length > 0) {
    await db.collection('word_books').doc(existingWordBook.data[0]._id).update({
      data: {
        totalWords: processedWords.length,
        updateTime: now
      }
    });
  } else {
    await db.collection('word_books').add({ data: wordBookInfo });
  }

  return createResponse(RESPONSE_CODE.SUCCESS, {
    importedCount,
    wordBookId
  }, `成功导入 ${importedCount} 个单词`);
}

/**
 * 获取单词本列表
 */
async function getWordBooks() {
  const result = await db.collection('word_books')
    .orderBy('updateTime', 'desc')
    .get();

  return createResponse(RESPONSE_CODE.SUCCESS, {
    wordBooks: result.data
  }, '获取成功');
}

/**
 * 获取单词
 */
async function getWords(wordBookId) {
  if (!wordBookId) {
    return createResponse(RESPONSE_CODE.PARAM_ERROR, null, '缺少单词本ID');
  }

  const result = await db.collection('words')
    .where({ wordBookId: wordBookId })
    .orderBy('word', 'asc')
    .get();

  return createResponse(RESPONSE_CODE.SUCCESS, {
    words: result.data,
    total: result.data.length
  }, '获取成功');
}

/**
 * 清空单词本
 */
async function clearWordBook(wordBookId, silent = false) {
  if (!wordBookId) {
    if (silent) return;
    return createResponse(RESPONSE_CODE.PARAM_ERROR, null, '缺少单词本ID');
  }

  // 删除单词
  const wordsResult = await db.collection('words')
    .where({ wordBookId: wordBookId })
    .get();

  const deletePromises = wordsResult.data.map(word =>
    db.collection('words').doc(word._id).remove()
  );

  await Promise.all(deletePromises);

  if (silent) return;

  return createResponse(RESPONSE_CODE.SUCCESS, {
    deletedCount: wordsResult.data.length
  }, `成功清空 ${wordsResult.data.length} 个单词`);
}

/**
 * 更新单词学习进度
 */
async function updateWord(wordId, updates) {
  if (!wordId || !updates) {
    return createResponse(RESPONSE_CODE.PARAM_ERROR, null, '缺少必填参数');
  }

  const now = new Date();
  const updateData = { ...updates, updateTime: now };

  await db.collection('words').doc(wordId).update({
    data: updateData
  });

  return createResponse(RESPONSE_CODE.SUCCESS, { wordId }, '更新成功');
}

/**
 * 获取新单词（待学习）
 */
async function getNewWords(wordBookId, limit = 10) {
  let result;
  const whereCondition = { masterLevel: 0 };
  
  if (wordBookId && wordBookId !== 'all') {
    whereCondition.wordBookId = wordBookId;
    result = await db.collection('words')
      .where(whereCondition)
      .limit(limit)
      .get();
  } else {
    result = await db.collection('words')
      .where(whereCondition)
      .limit(limit)
      .get();
  }

  return createResponse(RESPONSE_CODE.SUCCESS, {
    words: result.data
  }, '获取成功');
}

/**
 * 获取需要复习的单词
 */
async function getWordsForReview(wordBookId) {
  let result;
  const now = new Date();
  const whereCondition = { 
    masterLevel: _.gt(0),
    nextReviewTime: _.lte(now)
  };
  
  if (wordBookId && wordBookId !== 'all') {
    whereCondition.wordBookId = wordBookId;
    result = await db.collection('words')
      .where(whereCondition)
      .limit(20)
      .get();
  } else {
    result = await db.collection('words')
      .where(whereCondition)
      .limit(20)
      .get();
  }

  return createResponse(RESPONSE_CODE.SUCCESS, {
    words: result.data
  }, '获取成功');
}

/**
 * 获取今日学习记录
 */
async function getTodayRecord(openid, date) {
  if (!openid || !date) {
    return createResponse(RESPONSE_CODE.PARAM_ERROR, null, '缺少必填参数');
  }

  const result = await db.collection('learning_records')
    .where({ openid, date })
    .get();

  if (result.data.length > 0) {
    return createResponse(RESPONSE_CODE.SUCCESS, result.data[0], '获取成功');
  }

  return createResponse(RESPONSE_CODE.SUCCESS, {
    openid,
    date,
    wordCount: 0,
    reviewCount: 0,
    correctCount: 0,
    wrongCount: 0
  }, '获取成功');
}

/**
 * 更新今日学习记录
 */
async function updateTodayRecord(openid, date, updates) {
  if (!openid || !date || !updates) {
    return createResponse(RESPONSE_CODE.PARAM_ERROR, null, '缺少必填参数');
  }

  const now = new Date();
  const result = await db.collection('learning_records')
    .where({ openid, date })
    .get();

  if (result.data.length > 0) {
    const record = result.data[0];
    const newUpdates = {};
    
    Object.keys(updates).forEach(key => {
      newUpdates[key] = _.inc(updates[key]);
    });
    
    newUpdates.updateTime = now;
    
    await db.collection('learning_records').doc(record._id).update({
      data: newUpdates
    });
  } else {
    const newRecord = {
      openid,
      date,
      wordCount: updates.wordCount || 0,
      reviewCount: updates.reviewCount || 0,
      correctCount: updates.correctCount || 0,
      wrongCount: updates.wrongCount || 0,
      createTime: now,
      updateTime: now
    };
    
    await db.collection('learning_records').add({ data: newRecord });
  }

  return createResponse(RESPONSE_CODE.SUCCESS, null, '更新成功');
}
