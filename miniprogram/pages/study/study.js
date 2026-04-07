const storage = require('../../utils/storage.js')
const srs = require('../../utils/srs.js')

// 今日心情
const todayMoods = [
  '适合探索的日子', '微风拂面，心境平和', '今日宜学新词',
  '阳光明媚，思绪清晰', '宁静的时刻，适合沉淀', '新的一天，新的发现'
]

// 随机诗句
const randomVerses = [
  '学而不思则罔，思而不学则殆',
  '千里之行，始于足下',
  '温故而知新，可以为师矣',
  '博学之，审问之，慎思之，明辨之，笃行之',
  '不积跬步，无以至千里',
  '书山有路勤为径，学海无涯苦作舟'
]

// 探索描述
const learnDescs = [
  '去发现那些未曾谋面的词汇',
  '每一次探索都是新的相遇',
  '在陌生的词海中寻找惊喜'
]

// 温习描述
const reviewDescs = [
  '与旧友重逢，温故知新',
  '有些记忆值得再次品味',
  '让熟悉的词汇更加牢固'
]

// 进度提示
const progressHints = [
  '点滴积累，终成江河',
  '循序渐进，水到渠成',
  '不急不躁，稳步前行'
]

Page({
  data: {
    // 诗意化数据
    todayMood: '',
    randomVerse: '',
    learnDesc: '',
    reviewDesc: '',
    progressHint: '',
    
    // 基础数据
    dailyGoal: 20,
    todayLearned: 0,
    todayReviewed: 0,
    streakDays: 0,
    progressPercent: 0,
    totalWords: 0,
    totalReview: 0,
    correctCount: 0,
    wrongCount: 0,
    wordbooks: [],
    selectedWordbookId: 'all',
    selectedWordbookName: '全部词卷',
    showWordbookPicker: false,
    isLoading: false,
    
    // 搜索相关
    searchKeyword: '',
    searchResult: null,
    showSearchResult: false
  },

  onLoad(options) {
    this.initPoeticData()
    this.loadSettings()
    this.loadWordbooks()
    this.loadStats()
    this.loadWords()
  },

  onShow() {
    this.loadSettings()
    this.loadWordbooks()
    this.loadStats()
    this.loadWords()
  },

  // 初始化诗意化数据
  initPoeticData() {
    this.setData({
      todayMood: todayMoods[Math.floor(Math.random() * todayMoods.length)],
      randomVerse: randomVerses[Math.floor(Math.random() * randomVerses.length)],
      learnDesc: learnDescs[Math.floor(Math.random() * learnDescs.length)],
      reviewDesc: reviewDescs[Math.floor(Math.random() * reviewDescs.length)],
      progressHint: progressHints[Math.floor(Math.random() * progressHints.length)]
    })
  },

  loadSettings() {
    const settings = storage.getSettings()
    this.setData({ 
      dailyGoal: settings.dailyGoal || 20
    })
  },

  async loadWordbooks() {
    this.setData({ isLoading: true })
    try {
      const cloudWordbooks = await storage.getCloudWordbooks()
      
      const wordbooks = cloudWordbooks.map(wb => ({
        id: wb._id,
        name: wb.name === 'highschool' ? '高中英语词汇' : 
              wb.name === 'cet4' ? 'CET4词汇' : 
              wb.name === 'cet6' ? 'CET6词汇' : wb.name,
        type: wb.name,
        wordCount: wb.totalWords || 0
      }))
      
      wordbooks.unshift({
        id: 'all',
        name: '全部词卷',
        type: 'all',
        wordCount: wordbooks.reduce((sum, wb) => sum + (wb.wordCount || 0), 0)
      })
      
      const selectedWordbook = wordbooks.find(wb => wb.id === this.data.selectedWordbookId)
      
      this.setData({ 
        wordbooks,
        selectedWordbookName: selectedWordbook?.name || '全部词卷'
      })
    } catch (error) {
      console.error('加载词卷失败:', error)
      wx.showToast({
        title: '加载词卷失败',
        icon: 'none'
      })
    } finally {
      this.setData({ isLoading: false })
    }
  },

  async getSelectedWords() {
    if (this.data.selectedWordbookId === 'all') {
      const wordbooks = this.data.wordbooks.filter(wb => wb.id !== 'all')
      let allWords = []
      for (const wb of wordbooks) {
        const words = await storage.getCloudWords(wb.name)
        allWords = allWords.concat(words)
      }
      return allWords
    }
    const selectedWordbook = this.data.wordbooks.find(wb => wb.id === this.data.selectedWordbookId)
    if (selectedWordbook) {
      return await storage.getCloudWords(selectedWordbook.name)
    }
    return []
  },

  async loadStats() {
    try {
      const todayRecord = await storage.getCloudTodayRecord()
      const streakDays = storage.getStudyStreak()
      const wordbook = await this.getSelectedWords()
      const progress = srs.getLearningProgress(wordbook, this.data.dailyGoal)
      
      this.setData({
        todayLearned: todayRecord.wordCount || 0,
        todayReviewed: todayRecord.reviewCount || 0,
        streakDays,
        progressPercent: progress.progress,
        correctCount: todayRecord.correctCount || 0,
        wrongCount: todayRecord.wrongCount || 0
      })
    } catch (error) {
      console.error('加载统计数据失败:', error)
    }
  },

  async loadWords() {
    try {
      const selectedWordbook = this.data.wordbooks.find(wb => wb.id === this.data.selectedWordbookId)
      const wordbookName = selectedWordbook?.type || 'all'
      
      let words = []
      let reviewWords = []
      
      if (wordbookName === 'all') {
        const wordbooks = this.data.wordbooks.filter(wb => wb.id !== 'all')
        for (const wb of wordbooks) {
          const wbWords = await storage.getCloudWords(wb.type)
          words = words.concat(wbWords)
        }
        reviewWords = words
      } else {
        words = await storage.getCloudWords(wordbookName)
        reviewWords = words
      }
      
      this.setData({
        totalWords: words.length,
        totalReview: reviewWords.length
      })
    } catch (error) {
      console.error('加载单词失败:', error)
    }
  },

  toggleWordbookPicker() {
    this.setData({ showWordbookPicker: !this.data.showWordbookPicker })
  },

  selectWordbook(e) {
    const id = e.currentTarget.dataset.id
    const wordbook = this.data.wordbooks.find(wb => wb.id === id)
    if (!wordbook) return
    
    this.setData({ 
      selectedWordbookId: id,
      selectedWordbookName: wordbook.name,
      showWordbookPicker: false
    })
    this.loadStats()
    this.loadWords()
  },

  async goToLearnMode() {
    try {
      const selectedWordbook = this.data.wordbooks.find(wb => wb.id === this.data.selectedWordbookId)
      const wordbookName = selectedWordbook?.type || 'all'
      
      let words = []
      
      if (wordbookName === 'all') {
        const wordbooks = this.data.wordbooks.filter(wb => wb.id !== 'all')
        for (const wb of wordbooks) {
          const wbWords = await storage.getCloudWords(wb.type)
          words = words.concat(wbWords)
        }
      } else {
        words = await storage.getCloudWords(wordbookName)
      }
      
      if (words.length === 0) {
        wx.showToast({
          title: '暂无可探索词汇',
          icon: 'none'
        })
        return
      }
      
      const url = `/pages/learn-mode/learn-mode?wordbookId=${wordbookName}&wordbookName=${selectedWordbook?.name || '探索'}&useCloud=true`
      wx.navigateTo({ url })
    } catch (error) {
      console.error('获取探索词汇失败:', error)
      wx.showToast({
        title: '加载失败',
        icon: 'none'
      })
    }
  },

  async goToReviewMode() {
    try {
      const selectedWordbook = this.data.wordbooks.find(wb => wb.id === this.data.selectedWordbookId)
      const wordbookName = selectedWordbook?.type || 'all'
      
      let words = []
      
      if (wordbookName === 'all') {
        const wordbooks = this.data.wordbooks.filter(wb => wb.id !== 'all')
        for (const wb of wordbooks) {
          const wbWords = await storage.getCloudWords(wb.type)
          words = words.concat(wbWords)
        }
      } else {
        words = await storage.getCloudWords(wordbookName)
      }
      
      if (words.length === 0) {
        wx.showToast({
          title: '暂无可温习词汇',
          icon: 'none'
        })
        return
      }
      
      wx.navigateTo({
        url: `/pages/review-mode/review-mode?wordbookId=${wordbookName}&wordbookName=${selectedWordbook?.name || '温习'}&useCloud=true`
      })
    } catch (error) {
      console.error('获取温习词汇失败:', error)
      wx.showToast({
        title: '加载失败',
        icon: 'none'
      })
    }
  },

  onShareAppMessage() {
    const { randomVerse } = this.data
    return {
      title: `${randomVerse} —— 来一起探索语言`,
      path: '/pages/index/index'
    }
  },

  // ========== 搜索单词功能 ==========
  onSearchInput(e) {
    this.setData({ searchKeyword: e.detail.value })
  },

  async searchWord() {
    const keyword = this.data.searchKeyword.trim()
    if (!keyword) {
      wx.showToast({ title: '请输入单词', icon: 'none' })
      return
    }

    this.setData({ 
      searchResult: null,
      showSearchResult: true 
    })

    try {
      // 先从本地词库搜索
      let foundWord = null
      const wordbooks = this.data.wordbooks.filter(wb => wb.id !== 'all')
      
      for (const wb of wordbooks) {
        const words = await storage.getCloudWords(wb.type)
        foundWord = words.find(w => 
          w.word.toLowerCase() === keyword.toLowerCase()
        )
        if (foundWord) break
      }

      if (foundWord) {
        // 找到单词，构造搜索结果
        const searchResult = {
          word: foundWord.word,
          phonetic: foundWord.phonetic || '',
          meaning: foundWord.meaning || '',
          examples: foundWord.example ? [{ 
            sentence: foundWord.example, 
            translation: foundWord.exampleTranslation || '' 
          }] : []
        }
        this.setData({ searchResult })
      } else {
        // 未找到，调用AI生成例句
        await this.generateExamplesFromAI(keyword)
      }
    } catch (error) {
      console.error('搜索单词失败:', error)
      wx.showToast({ title: '查询失败', icon: 'none' })
      this.setData({ showSearchResult: false })
    }
  },

  async generateExamplesFromAI(word) {
    const app = getApp()
    const settings = wx.getStorageSync('settings') || {}
    const userLevel = settings.level || 'intermediate'
    
    try {
      const res = await wx.cloud.callFunction({
        name: 'generateExamples',
        data: {
          word: word,
          meaning: word,
          level: userLevel,
          count: 3
        }
      })

      if (res.result.code === 0 && res.result.data.examples) {
        const searchResult = {
          word: word,
          phonetic: '',
          meaning: '',
          examples: res.result.data.examples
        }
        this.setData({ searchResult })
      } else {
        // AI生成失败，显示基础信息
        const searchResult = {
          word: word,
          phonetic: '',
          meaning: '',
          examples: []
        }
        this.setData({ searchResult })
      }
    } catch (error) {
      console.error('生成例句失败:', error)
      // 显示基础信息
      const searchResult = {
        word: word,
        phonetic: '',
        meaning: '',
        examples: []
      }
      this.setData({ searchResult })
    }
  },

  hideSearchResult() {
    this.setData({ 
      showSearchResult: false,
      searchResult: null 
    })
  }
})
