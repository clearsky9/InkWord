const tts = require('../../utils/tts.js')
const storage = require('../../utils/storage.js')
const srs = require('../../utils/srs.js')

Page({
  data: {
    words: [],
    currentIndex: 0,
    currentWord: null,
    showAnswer: false,
    totalWords: 0,
    completed: false,
    wordbookId: '',
    wordbookName: '',
    useCloud: false,
    isLoading: false,
    showSpellDialog: false,
    showFamiliarDialog: false,
    spellInput: '',
    spellSuccess: false
  },

  onLoad(options) {
    const wordbookId = options.wordbookId || ''
    const wordbookName = options.wordbookName || '复习'
    const useCloud = options.useCloud === 'true'
    this.setData({ wordbookId, wordbookName, useCloud })
    wx.setNavigationBarTitle({ title: wordbookName })
    this.loadWords()
  },

  async getSelectedWords() {
    if (!this.data.wordbookId || this.data.wordbookId === 'all') {
      return storage.getAllWords()
    }
    return storage.getWordsByWordbook(this.data.wordbookId) || []
  },

  async loadWords() {
    console.log('=== review-mode loadWords 开始 ===')
    this.setData({ isLoading: true })
    try {
      let words
      
      console.log('useCloud:', this.data.useCloud)
      console.log('wordbookId:', this.data.wordbookId)
      
      if (this.data.useCloud) {
        const wordbookName = this.data.wordbookId
        console.log('从云数据库获取单词，wordbookName:', wordbookName)
        let allWords = []
        if (wordbookName === 'all') {
          const wordbooks = await storage.getCloudWordbooks()
          for (const wb of wordbooks) {
            const wbWords = await storage.getCloudWords(wb.name)
            allWords = allWords.concat(wbWords)
          }
        } else {
          allWords = await storage.getCloudWords(wordbookName)
        }
        console.log('获取到的总单词数量:', allWords.length)
        words = srs.getWordsForReview(allWords)
        console.log('需要复习的单词数量:', words.length)
        if (words.length === 0) {
          console.log('没有需要复习的单词，使用最近学习的单词')
          words = allWords
            .filter(w => (w.masteryLevel || w.masterLevel || 0) > 0)
            .slice(0, Math.min(20, allWords.length))
        }
      } else {
        console.log('使用本地存储')
        const wordbook = await this.getSelectedWords()
        words = srs.getWordsForReview(wordbook)
      }
      
      console.log('最终单词数量:', words.length)
      
      if (words.length === 0) {
        console.log('没有单词，返回上一页')
        wx.showToast({ title: '暂无可复习单词', icon: 'none' })
        setTimeout(() => wx.navigateBack(), 1500)
        return
      }
      
      console.log('选择的单词:', words)
      console.log('第一个单词:', words[0])
      
      this.setData({
        words: words,
        totalWords: words.length,
        currentWord: words[0],
        currentIndex: 0
      })
      
      if (words[0]) {
        setTimeout(() => this.speakWord(), 300)
      }
    } catch (error) {
      console.error('加载单词失败:', error)
      wx.showToast({ title: '加载失败', icon: 'none' })
    } finally {
      this.setData({ isLoading: false })
    }
  },

  goBack() {
    wx.navigateBack()
  },

  speakWord() {
    if (this.data.currentWord) {
      tts.speak(this.data.currentWord.word, 'en').catch(() => {
        wx.showToast({ title: '朗读失败', icon: 'none' })
      })
    }
  },

  showAnswer() {
    this.setData({ showAnswer: true })
  },

  async markWord(e) {
    const mastery = e.currentTarget.dataset.mastery
    const word = this.data.currentWord
    
    if (!word) return
    
    let performance
    if (mastery === 'know') {
      performance = 'easy'
    } else if (mastery === 'vague') {
      performance = 'hard'
    } else {
      performance = 'again'
    }
    
    const srsResult = srs.calculateNextReview(word, performance)
    const updates = {
      ...srsResult,
      masterLevel: srsResult.masteryLevel || 0,
      nextReviewTime: srsResult.nextReviewDate || new Date()
    }
    
    // 如果用户选择"铭记"，将单词标记为盛开状态
    if (mastery === 'know') {
      updates.memoryGardenState = 'blooming'
      updates.lastBloomDate = new Date().toISOString()
      
      // 添加到记忆花园盛开列表
      const bloomingWords = wx.getStorageSync('bloomingWords') || []
      if (!bloomingWords.find(w => w.word === (word.word || word.id))) {
        bloomingWords.push({
          word: word.word || word.id,
          meaning: word.meaning,
          bloomDate: new Date().toISOString()
        })
        wx.setStorageSync('bloomingWords', bloomingWords)
      }
    }
    
    if (this.data.useCloud && word._id) {
      await storage.updateCloudWord(word._id, updates)
      await storage.updateCloudTodayRecord({
        reviewCount: 1,
        correctCount: mastery === 'know' ? 1 : 0,
        wrongCount: mastery === 'forgot' ? 1 : 0
      })
    } else {
      storage.updateWord(word.word || word.id, srsResult)
      storage.updateTodayRecord('reviewCount', 1)
      if (mastery === 'know') {
        storage.updateTodayRecord('correctCount', 1)
      } else if (mastery === 'forgot') {
        storage.updateTodayRecord('wrongCount', 1)
      }
    }
    
    this.nextWord()
  },

  nextWord() {
    const nextIndex = this.data.currentIndex + 1
    
    if (nextIndex >= this.data.totalWords) {
      this.setData({ completed: true })
      wx.showModal({
        title: '复习完成',
        content: `本次复习了 ${this.data.totalWords} 个单词！`,
        showCancel: false,
        confirmText: '返回',
        success: () => {
          wx.navigateBack()
        }
      })
      return
    }
    
    const word = this.data.words[nextIndex]
    this.setData({
      currentIndex: nextIndex,
      currentWord: word,
      showAnswer: false,
      spellInput: '',
      spellSuccess: false
    })
    
    setTimeout(() => this.speakWord(), 300)
  },

  // 显示默写弹窗
  showSpellDialog() {
    this.setData({ 
      showSpellDialog: true,
      spellInput: '',
      spellSuccess: false
    })
  },

  // 隐藏默写弹窗
  hideSpellDialog() {
    this.setData({ showSpellDialog: false })
  },

  // 输入处理
  onSpellInput(e) {
    this.setData({ spellInput: e.detail.value })
  },

  // 检查拼写
  checkSpell() {
    const { spellInput, currentWord } = this.data
    if (!spellInput.trim()) {
      wx.showToast({ title: '请输入单词', icon: 'none' })
      return
    }
    
    const isCorrect = spellInput.trim().toLowerCase() === (currentWord.word || '').toLowerCase()
    
    if (isCorrect) {
      this.setData({ spellSuccess: true })
      // 标记为已掌握
      this.markWord({ currentTarget: { dataset: { mastery: 'know' } } })
    } else {
      wx.showToast({ title: '拼写有误，请再试', icon: 'none' })
      this.setData({ spellInput: '' })
    }
  },

  // 显示熟词标记弹窗
  markAsFamiliar() {
    this.setData({ showFamiliarDialog: true })
  },

  // 隐藏熟词标记弹窗
  hideFamiliarDialog() {
    this.setData({ showFamiliarDialog: false })
  },

  // 确认标记为熟词
  async confirmMarkAsFamiliar() {
    const { currentWord } = this.data
    if (!currentWord) return
    
    // 更新单词为已掌握状态
    const updates = {
      masteryLevel: 4,
      familiar: true,
      familiarDate: new Date().toISOString()
    }
    
    if (this.data.useCloud && currentWord._id) {
      await storage.updateCloudWord(currentWord._id, updates)
    } else {
      storage.updateWord(currentWord.word || currentWord.id, updates)
    }
    
    this.setData({ showFamiliarDialog: false })
    wx.showToast({ title: '已标记为熟词', icon: 'success' })
    
    // 自动进入下一个单词
    setTimeout(() => this.nextWord(), 1000)
  },

  // 阻止冒泡
  stopPropagation() {}
})
