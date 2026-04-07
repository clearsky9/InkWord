const tts = require('../../utils/tts.js')
const storage = require('../../utils/storage.js')
const srs = require('../../utils/srs.js')

// 学习过程中的诗句
const learningPoems = [
  '学而时习之', '温故而知新', '不积跬步，无以至千里',
  '书山有路勤为径', '学海无涯苦作舟', '千里之行，始于足下',
  '博观而约取', '厚积而薄发', '业精于勤，荒于嬉'
]

Page({
  data: {
    words: [],
    currentIndex: 0,
    currentWord: null,
    showAnswer: false,
    selectedOption: -1,
    isCorrect: null,
    totalWords: 0,
    completed: false,
    wordbookId: '',
    wordbookName: '',
    isFavorite: false,
    showSpellDialog: false,
    showFamiliarDialog: false,
    spellInput: '',
    spellSuccess: false,
    useCloud: false,
    isLoading: false,
    options: [],
    correctIndex: 0,
    currentPoem: ''
  },

  onLoad(options) {
    console.log('=== learn-mode onLoad ===')
    console.log('接收到的参数:', options)
    const wordbookId = options.wordbookId || ''
    const wordbookName = options.wordbookName || '学习'
    const useCloud = options.useCloud === 'true'
    console.log('解析后 - wordbookId:', wordbookId)
    console.log('解析后 - wordbookName:', wordbookName)
    console.log('解析后 - useCloud:', useCloud)
    this.setData({ 
      wordbookId, 
      wordbookName, 
      useCloud,
      currentPoem: learningPoems[Math.floor(Math.random() * learningPoems.length)]
    })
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
    console.log('=== learn-mode loadWords 开始 ===')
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
        words = srs.getNewWords(allWords, 10)
        console.log('新单词数量:', words.length)
        if (words.length === 0) {
          console.log('没有新单词，使用未学习的单词')
          words = allWords
            .filter(w => (w.masteryLevel || w.masterLevel || 0) === 0)
            .slice(0, 10)
        }
      } else {
        console.log('使用本地存储')
        const wordbook = await this.getSelectedWords()
        words = srs.getNewWords(wordbook, 10)
      }
      
      console.log('最终单词数量:', words.length)
      
      if (words.length === 0) {
        console.log('没有单词，返回上一页')
        wx.showToast({ title: '暂无可学单词', icon: 'none' })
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
      
      console.log('设置data完成，currentWord:', this.data.currentWord)
      
      if (words[0]) {
        await this.loadOptionsForCurrentWord()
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

  goToSettings() {
    wx.navigateTo({ url: '/pages/settings/settings' })
  },

  toggleFavorite() {
    this.setData({ isFavorite: !this.data.isFavorite })
    wx.showToast({ 
      title: this.data.isFavorite ? '已收藏' : '已取消收藏', 
      icon: 'none' 
    })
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

  async selectOption(e) {
    if (this.data.showAnswer) return
    
    const index = e.currentTarget.dataset.index
    const isCorrect = index === this.data.correctIndex
    const word = this.data.currentWord
    
    this.setData({
      selectedOption: index,
      isCorrect,
      showAnswer: true
    })
    
    const performance = isCorrect ? 'good' : 'again'
    const srsResult = srs.calculateNextReview(word, performance)
    
    const updates = {
      ...srsResult,
      learnDate: new Date().toISOString(),
      masterLevel: srsResult.masteryLevel || 0,
      nextReviewTime: srsResult.nextReviewDate || new Date()
    }
    
    if (this.data.useCloud && word._id) {
      await storage.updateCloudWord(word._id, updates)
      await storage.updateCloudTodayRecord({
        wordCount: 1,
        correctCount: isCorrect ? 1 : 0,
        wrongCount: isCorrect ? 0 : 1
      })
    } else {
      storage.updateWord(word.word || word.id, updates)
      storage.updateTodayRecord('wordCount', 1)
      if (isCorrect) {
        storage.updateTodayRecord('correctCount', 1)
      } else {
        storage.updateTodayRecord('wrongCount', 1)
      }
    }
  },

  async updateWordLearnedStatus() {
    const word = this.data.currentWord
    if (!word) return
    
    const srsResult = srs.calculateNextReview(word, 'good')
    const updates = {
      ...srsResult,
      learnDate: new Date().toISOString(),
      masterLevel: srsResult.masteryLevel || 0,
      nextReviewTime: srsResult.nextReviewDate || new Date()
    }
    
    if (this.data.useCloud && word._id) {
      await storage.updateCloudWord(word._id, updates)
      await storage.updateCloudTodayRecord({
        wordCount: 1,
        correctCount: 1
      })
    } else {
      storage.updateWord(word.word || word.id, updates)
      storage.updateTodayRecord('wordCount', 1)
      storage.updateTodayRecord('correctCount', 1)
    }
  },

  async nextWord() {
    if (this.data.showAnswer && this.data.selectedOption === -1) {
      this.updateWordLearnedStatus()
    }

    const nextIndex = this.data.currentIndex + 1
    
    if (nextIndex >= this.data.totalWords) {
      this.setData({ completed: true })
      wx.showModal({
        title: '学习完成',
        content: `本次学习了 ${this.data.totalWords} 个单词！`,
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
      selectedOption: -1,
      isCorrect: null,
      options: [],
      currentPoem: learningPoems[Math.floor(Math.random() * learningPoems.length)]
    })
    
    await this.loadOptionsForCurrentWord()
    setTimeout(() => this.speakWord(), 300)
  },

  showSpellDialog() {
    this.setData({ showSpellDialog: true, spellInput: '', spellSuccess: false, showAnswer: false })
  },

  hideSpellDialog() {
    this.setData({ showSpellDialog: false, spellSuccess: false })
  },

  spellComplete() {
    this.setData({ showSpellDialog: false, spellSuccess: false })
    this.nextWord()
  },

  onSpellInput(e) {
    this.setData({ spellInput: e.detail.value })
  },

  checkSpell() {
    const userSpell = this.data.spellInput.trim().toLowerCase()
    const correctSpell = this.data.currentWord.word.toLowerCase()
    
    if (userSpell === correctSpell) {
      this.setData({ spellSuccess: true })
      wx.showToast({ title: '拼写正确！', icon: 'success' })
      this.updateWordLearnedStatus()
      this.setData({ showAnswer: true })
      setTimeout(() => {
        this.spellComplete()
      }, 1500)
    } else {
      wx.showToast({ title: '拼写错误', icon: 'none' })
    }
  },

  markAsFamiliar() {
    this.setData({ showFamiliarDialog: true })
  },

  hideFamiliarDialog() {
    this.setData({ showFamiliarDialog: false })
  },

  async confirmMarkAsFamiliar() {
    const word = this.data.currentWord
    const updates = {
      isFamiliar: true,
      masteryLevel: 5,
      masterLevel: 5
    }
    
    if (this.data.useCloud && word._id) {
      await storage.updateCloudWord(word._id, updates)
    } else {
      storage.updateWord(word.word || word.id, updates)
    }
    
    wx.showToast({ title: '已标记为熟词', icon: 'success' })
    this.hideFamiliarDialog()
    this.nextWord()
  },

  stopPropagation() {},

  async getRandomOptions() {
    const currentWord = this.data.currentWord
    if (!currentWord) return { options: [], correctIndex: 0 }
    
    const correctMeaning = currentWord.meaning
    const allMeanings = [correctMeaning]
    
    if (this.data.useCloud) {
      try {
        let allWords = []
        if (this.data.wordbookId === 'all') {
          const wordbooks = await storage.getCloudWordbooks()
          for (const wb of wordbooks) {
            const wbWords = await storage.getCloudWords(wb.name)
            allWords = allWords.concat(wbWords)
          }
        } else {
          allWords = await storage.getCloudWords(this.data.wordbookId)
        }
        
        const otherWords = allWords
          .filter(w => w.word !== currentWord.word && w.meaning)
          .slice(0, 3)
        
        otherWords.forEach(w => allMeanings.push(w.meaning))
      } catch (error) {
        console.error('获取其他单词释义失败:', error)
      }
    } else {
      const wordbook = await this.getSelectedWords()
      const otherWords = wordbook
        .filter(w => w.word !== currentWord.word && w.meaning)
        .slice(0, 3)
      
      otherWords.forEach(w => allMeanings.push(w.meaning))
    }
    
    while (allMeanings.length < 4) {
      allMeanings.push('其他释义')
    }
    
    const shuffled = this.shuffleArray(allMeanings)
    const correctIndex = shuffled.indexOf(correctMeaning)
    
    return { options: shuffled, correctIndex }
  },

  async loadOptionsForCurrentWord() {
    const result = await this.getRandomOptions()
    this.setData({ 
      options: result.options,
      correctIndex: result.correctIndex
    })
  },

  shuffleArray(array) {
    const arr = [...array]
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1))
      ;[arr[i], arr[j]] = [arr[j], arr[i]]
    }
    return arr
  }
})
