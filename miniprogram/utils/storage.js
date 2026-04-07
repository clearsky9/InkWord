const STORAGE_KEYS = {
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
}

const DEFAULT_SETTINGS = {
  dailyGoal: 20,
  dailyDuration: 30,
  reminderEnabled: false,
  reminderTime: '09:00',
  language: 'en',
  level: 'intermediate',
  accent: 'us',
  autoPlaySound: true,
  showPhonetic: true,
  darkMode: false
}

function initStorage() {
  const defaults = {
    [STORAGE_KEYS.WORDBOOKS]: [],
    [STORAGE_KEYS.WORDS]: [],
    [STORAGE_KEYS.LEARNING_RECORDS]: [],
    [STORAGE_KEYS.AI_RECORDS]: [],
    [STORAGE_KEYS.DIALOGUE_HISTORY]: [],
    [STORAGE_KEYS.SETTINGS]: DEFAULT_SETTINGS,
    [STORAGE_KEYS.USER_INFO]: null,
    [STORAGE_KEYS.LAST_LOGIN_DATE]: null,
    [STORAGE_KEYS.FAVORITE_SENTENCES]: [],
    [STORAGE_KEYS.STUDY_PLANS]: []
  }

  Object.keys(defaults).forEach(key => {
    try {
      if (wx.getStorageSync(key) === '' || wx.getStorageSync(key) === null) {
        wx.setStorageSync(key, defaults[key])
      }
    } catch (e) {
      console.error(`初始化存储失败: ${key}`, e)
      wx.setStorageSync(key, defaults[key])
    }
  })
}

function getStorage(key) {
  try {
    return wx.getStorageSync(key)
  } catch (e) {
    console.error(`读取存储失败: ${key}`, e)
    return null
  }
}

function setStorage(key, value) {
  try {
    wx.setStorageSync(key, value)
    return true
  } catch (e) {
    console.error(`写入存储失败: ${key}`, e)
    return false
  }
}

function getWordbook() {
  return getStorage(STORAGE_KEYS.WORDBOOKS) || []
}

function saveWordbook(wordbook) {
  return setStorage(STORAGE_KEYS.WORDBOOKS, wordbook)
}

function addWord(word) {
  const words = getAllWords()
  const exists = words.find(w => w.word.toLowerCase() === word.word.toLowerCase())
  if (exists) {
    return { success: false, message: '单词已存在' }
  }
  
  const newWord = {
    ...word,
    id: Date.now().toString(),
    addDate: new Date().toISOString(),
    masteryLevel: 0,
    reviewCount: 0,
    correctCount: 0,
    wrongCount: 0
  }
  
  words.push(newWord)
  saveWords(words)
  return { success: true, word: newWord }
}

function updateWord(wordId, updates) {
  const words = getAllWords()
  const index = words.findIndex(w => w.id === wordId || w.word === wordId)
  
  if (index === -1) {
    return { success: false, message: '单词不存在' }
  }
  
  words[index] = { ...words[index], ...updates, updateTime: new Date().toISOString() }
  saveWords(words)
  return { success: true, word: words[index] }
}

function deleteWord(wordId) {
  let words = getAllWords()
  const index = words.findIndex(w => w.id === wordId || w.word === wordId)
  
  if (index === -1) {
    return { success: false, message: '单词不存在' }
  }
  
  words.splice(index, 1)
  saveWords(words)
  return { success: true }
}

function getTodayDateString() {
  return new Date().toDateString()
}

async function getCloudWordbooks() {
  console.log('=== storage.getCloudWordbooks 调用 ===')
  try {
    const res = await wx.cloud.callFunction({
      name: 'importWords',
      data: {
        action: 'getWordBooks'
      }
    })
    console.log('云函数返回:', res)
    if (res.result.code === 0) {
      const wordBooks = res.result.data.wordBooks || []
      console.log('解析后的单词本:', wordBooks)
      return wordBooks
    }
    console.log('返回code不为0:', res.result.code)
    return []
  } catch (error) {
    console.error('获取云单词本失败:', error)
    return []
  }
}

async function getCloudWords(wordbookId) {
  console.log('=== storage.getCloudWords 调用 ===')
  console.log('参数 wordbookId:', wordbookId)
  try {
    const res = await wx.cloud.callFunction({
      name: 'importWords',
      data: {
        action: 'getWords',
        wordBookId: wordbookId
      }
    })
    console.log('云函数返回:', res)
    if (res.result.code === 0) {
      const words = res.result.data.words || []
      console.log('解析后的单词数量:', words.length)
      console.log('单词示例:', words[0])
      return words
    }
    console.log('返回code不为0:', res.result.code)
    return []
  } catch (error) {
    console.error('获取云单词失败:', error)
    return []
  }
}

async function getCloudNewWords(wordbookId, limit = 10) {
  try {
    const res = await wx.cloud.callFunction({
      name: 'importWords',
      data: {
        action: 'getNewWords',
        wordBookId: wordbookId,
        limit
      }
    })
    if (res.result.code === 0) {
      return res.result.data.words || []
    }
    return []
  } catch (error) {
    console.error('获取云新单词失败:', error)
    return []
  }
}

async function getCloudWordsForReview(wordbookId) {
  try {
    const res = await wx.cloud.callFunction({
      name: 'importWords',
      data: {
        action: 'getWordsForReview',
        wordBookId: wordbookId
      }
    })
    if (res.result.code === 0) {
      return res.result.data.words || []
    }
    return []
  } catch (error) {
    console.error('获取云复习单词失败:', error)
    return []
  }
}

async function updateCloudWord(wordId, updates) {
  try {
    const res = await wx.cloud.callFunction({
      name: 'importWords',
      data: {
        action: 'updateWord',
        wordId,
        updates
      }
    })
    return res.result.code === 0
  } catch (error) {
    console.error('更新云单词失败:', error)
    return false
  }
}

async function getCloudTodayRecord() {
  try {
    const res = await wx.cloud.callFunction({
      name: 'importWords',
      data: {
        action: 'getTodayRecord',
        date: getTodayDateString()
      }
    })
    if (res.result.code === 0) {
      return res.result.data || {
        wordCount: 0,
        reviewCount: 0,
        correctCount: 0,
        wrongCount: 0
      }
    }
    return {
      wordCount: 0,
      reviewCount: 0,
      correctCount: 0,
      wrongCount: 0
    }
  } catch (error) {
    console.error('获取云今日记录失败:', error)
    return {
      wordCount: 0,
      reviewCount: 0,
      correctCount: 0,
      wrongCount: 0
    }
  }
}

async function updateCloudTodayRecord(updates) {
  try {
    const res = await wx.cloud.callFunction({
      name: 'importWords',
      data: {
        action: 'updateTodayRecord',
        date: getTodayDateString(),
        updates
      }
    })
    return res.result.code === 0
  } catch (error) {
    console.error('更新云今日记录失败:', error)
    return false
  }
}

function getLearningRecords() {
  return getStorage(STORAGE_KEYS.LEARNING_RECORDS) || []
}

function saveLearningRecords(records) {
  return setStorage(STORAGE_KEYS.LEARNING_RECORDS, records)
}

function getTodayRecord() {
  const today = getTodayDateString()
  const records = getLearningRecords()
  return records.find(r => r.date === today) || {
    date: today,
    wordCount: 0,
    reviewCount: 0,
    dialogueCount: 0,
    duration: 0,
    correctCount: 0,
    wrongCount: 0
  }
}

function updateTodayRecord(field, increment) {
  const today = getTodayDateString()
  let records = getLearningRecords()
  let todayRecord = records.find(r => r.date === today)
  
  if (!todayRecord) {
    todayRecord = {
      date: today,
      wordCount: 0,
      reviewCount: 0,
      dialogueCount: 0,
      duration: 0,
      correctCount: 0,
      wrongCount: 0
    }
    records.push(todayRecord)
  }
  
  todayRecord[field] = (todayRecord[field] || 0) + increment
  saveLearningRecords(records)
  
  return todayRecord
}

function getStudyStreak() {
  const records = getLearningRecords()
  const sortedRecords = records
    .filter(r => r.wordCount > 0 || r.reviewCount > 0)
    .sort((a, b) => new Date(b.date) - new Date(a.date))
  
  if (sortedRecords.length === 0) return 0
  
  let streak = 0
  const today = new Date()
  
  for (let i = 0; i < sortedRecords.length; i++) {
    const recordDate = new Date(sortedRecords[i].date)
    const expectedDate = new Date(today)
    expectedDate.setDate(expectedDate.getDate() - i)
    
    if (recordDate.toDateString() === expectedDate.toDateString()) {
      streak++
    } else {
      break
    }
  }
  
  return streak
}

function getWeekData() {
  const records = getLearningRecords()
  const weekData = []
  const settings = getSettings()
  const dailyGoal = settings.dailyGoal || 20
  
  for (let i = 6; i >= 0; i--) {
    const date = new Date()
    date.setDate(date.getDate() - i)
    const dateStr = date.toDateString()
    const record = records.find(r => r.date === dateStr)
    
    const wordCount = record?.wordCount || 0
    const reviewCount = record?.reviewCount || 0
    const hasData = wordCount > 0 || reviewCount > 0
    
    weekData.push({
      date: `${date.getMonth() + 1}/${date.getDate()}`,
      day: ['日', '一', '二', '三', '四', '五', '六'][date.getDay()],
      wordCount: wordCount,
      reviewCount: reviewCount,
      total: wordCount + reviewCount,
      percent: hasData ? Math.min(100, Math.round((wordCount / dailyGoal) * 100)) : 0,
      hasData: hasData
    })
  }
  
  return weekData
}

function getMonthData() {
  const records = getLearningRecords()
  const monthData = []
  const today = new Date()
  
  for (let i = 29; i >= 0; i--) {
    const date = new Date(today)
    date.setDate(date.getDate() - i)
    const dateStr = date.toDateString()
    const record = records.find(r => r.date === dateStr)
    
    monthData.push({
      date: `${date.getMonth() + 1}/${date.getDate()}`,
      wordCount: record?.wordCount || 0,
      reviewCount: record?.reviewCount || 0,
      total: (record?.wordCount || 0) + (record?.reviewCount || 0)
    })
  }
  
  return monthData
}

function getSettings() {
  const settings = getStorage(STORAGE_KEYS.SETTINGS)
  return { ...DEFAULT_SETTINGS, ...settings }
}

function saveSettings(settings) {
  return setStorage(STORAGE_KEYS.SETTINGS, settings)
}

function updateSettings(updates) {
  const settings = getSettings()
  const newSettings = { ...settings, ...updates }
  return saveSettings(newSettings)
}

function getUserInfo() {
  return getStorage(STORAGE_KEYS.USER_INFO)
}

function saveUserInfo(userInfo) {
  return setStorage(STORAGE_KEYS.USER_INFO, userInfo)
}

function getReviewWords() {
  const wordbook = getAllWords()
  const now = new Date()
  
  return wordbook.filter(word => {
    if (!word.nextReviewDate) return false
    return new Date(word.nextReviewDate) <= now
  })
}

function getWeakWords(limit = 10) {
  const wordbook = getAllWords()
  
  return wordbook
    .filter(w => (w.masteryLevel || 0) > 0 && (w.masteryLevel || 0) < 4)
    .sort((a, b) => {
      const aWrong = (a.wrongCount || 0) - (a.correctCount || 0)
      const bWrong = (b.wrongCount || 0) - (b.correctCount || 0)
      return bWrong - aWrong
    })
    .slice(0, limit)
}

function getMasteredWords() {
  const wordbook = getAllWords()
  return wordbook.filter(w => (w.masteryLevel || 0) >= 4)
}

function getMasteryStats() {
  const wordbook = getAllWords()
  
  return {
    total: wordbook.length,
    notLearned: wordbook.filter(w => (w.masteryLevel || 0) === 0).length,
    learning: wordbook.filter(w => (w.masteryLevel || 0) > 0 && (w.masteryLevel || 0) < 4).length,
    mastered: wordbook.filter(w => (w.masteryLevel || 0) >= 4).length
  }
}

function exportData() {
  const data = {
    wordbook: getWordbook(),
    learningRecords: getLearningRecords(),
    settings: getSettings(),
    exportDate: new Date().toISOString(),
    version: '1.0'
  }
  return JSON.stringify(data, null, 2)
}

function importData(jsonString) {
  try {
    const data = JSON.parse(jsonString)
    
    if (data.wordbook) saveWordbook(data.wordbook)
    if (data.learningRecords) saveLearningRecords(data.learningRecords)
    if (data.settings) saveSettings(data.settings)
    
    return { success: true }
  } catch (e) {
    return { success: false, message: '数据格式错误' }
  }
}

function clearAllData() {
  Object.values(STORAGE_KEYS).forEach(key => {
    try {
      wx.removeStorageSync(key)
    } catch (e) {
      console.error(`清除存储失败: ${key}`, e)
    }
  })
  initStorage()
}

function getWordbooks() {
  return getStorage(STORAGE_KEYS.WORDBOOKS) || []
}

function saveWordbooks(wordbooks) {
  return setStorage(STORAGE_KEYS.WORDBOOKS, wordbooks)
}

function addWordbook(wordbook) {
  const wordbooks = getWordbooks()
  wordbooks.push(wordbook)
  saveWordbooks(wordbooks)
  return { success: true, wordbook }
}

function deleteWordbook(wordbookId) {
  let wordbooks = getWordbooks()
  const index = wordbooks.findIndex(wb => wb.id === wordbookId)
  
  if (index === -1) {
    return { success: false, message: '单词本不存在' }
  }
  
  wordbooks.splice(index, 1)
  saveWordbooks(wordbooks)
  return { success: true }
}

function setAllWords(words) {
  return saveWords(words)
}

function getWords() {
  return getStorage(STORAGE_KEYS.WORDS) || []
}

function saveWords(words) {
  return setStorage(STORAGE_KEYS.WORDS, words)
}

function getWordsByWordbook(wordbookId) {
  const words = getWords()
  return words.filter(w => w.wordbookId === wordbookId)
}

function addWords(words) {
  const existingWords = getWords()
  const newWords = [...existingWords, ...words]
  saveWords(newWords)
  return { success: true }
}

function getAllWords() {
  const words = getWords()
  return words
}

module.exports = {
  STORAGE_KEYS,
  initStorage,
  getStorage,
  setStorage,
  
  getWordbook,
  saveWordbook,
  addWord,
  updateWord,
  deleteWord,
  
  getWordbooks,
  saveWordbooks,
  addWordbook,
  deleteWordbook,
  getWords,
  saveWords,
  setAllWords,
  getWordsByWordbook,
  addWords,
  getAllWords,
  
  getLearningRecords,
  saveLearningRecords,
  getTodayRecord,
  updateTodayRecord,
  getStudyStreak,
  getWeekData,
  getMonthData,
  
  getSettings,
  saveSettings,
  updateSettings,
  
  getUserInfo,
  saveUserInfo,
  
  getReviewWords,
  getWeakWords,
  getMasteredWords,
  getMasteryStats,
  
  exportData,
  importData,
  clearAllData,
  
  getTodayDateString,
  
  getCloudWordbooks,
  getCloudWords,
  getCloudNewWords,
  getCloudWordsForReview,
  updateCloudWord,
  getCloudTodayRecord,
  updateCloudTodayRecord
}
