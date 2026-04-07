const storage = require('../../utils/storage.js')
const srs = require('../../utils/srs.js')

// 诗意问候语
const poeticGreetings = {
  dawn: ['晨光初现，万物苏醒', '黎明前的静谧，最适合思考', '一日之计，在于此刻'],
  morning: ['朝露未晞，正是读书时', '晨光熹微，心随字动', '新的一天，从一词开始'],
  noon: ['日正当空，稍作歇息', '午后时光，宜静心品味', '阳光正好，不如学个新词'],
  afternoon: ['午后慵懒，来杯咖啡配单词', '日影西斜，思绪正浓', '黄昏未至，时光尚早'],
  evening: ['暮色四合，灯火可亲', '夜幕降临，心灵归处', '晚风轻拂，与词为伴'],
  night: ['夜深人静，适合独处', '星河满天，思绪万千', '夜已深，愿你有个好梦']
}

// 农历日期（简化版）
const lunarDays = ['初一', '初二', '初三', '初四', '初五', '初六', '初七', '初八', '初九', '初十',
  '十一', '十二', '十三', '十四', '十五', '十六', '十七', '十八', '十九', '二十',
  '二十一', '二十二', '二十三', '二十四', '二十五', '二十六', '二十七', '二十八', '二十九', '三十']

// 每日偶遇的句子库
const dailySentences = [
  { en: 'The moon is a friend for the lonesome to talk to.', cn: '月亮是孤独者的倾诉对象。', source: 'Carl Sandburg' },
  { en: 'We are all in the gutter, but some of us are looking at the stars.', cn: '我们都身处阴沟，但仍有人仰望星空。', source: 'Oscar Wilde' },
  { en: 'The best time to plant a tree was 20 years ago. The second best time is now.', cn: '种一棵树最好的时间是二十年前，其次是现在。', source: 'Chinese Proverb' },
  { en: 'In the middle of difficulty lies opportunity.', cn: '困境之中，蕴藏着机遇。', source: 'Albert Einstein' },
  { en: 'The journey of a thousand miles begins with a single step.', cn: '千里之行，始于足下。', source: 'Lao Tzu' },
  { en: 'What we think, we become.', cn: '心之所想，身之所向。', source: 'Buddha' },
  { en: 'Happiness depends upon ourselves.', cn: '幸福取决于我们自己。', source: 'Aristotle' },
  { en: 'Turn your wounds into wisdom.', cn: '将伤痛化为智慧。', source: 'Oprah Winfrey' }
]

Page({
  data: {
    // 诗意化数据
    poeticTime: '',
    poeticGreeting: '',
    lunarDate: '',
    todayDate: '',
    
    // 每日偶遇
    dailySentence: null,
    
    // 记忆花园
    memoryPlants: [],
    gardenHint: '',
    bloomCount: 0,
    growCount: 0,
    witherCount: 0,
    todayBloomCount: 0,
    
    // 语言幽灵
    ghostWords: [],
    
    // 入口提示
    learnHint: '',
    reviewHint: '',
    dialogueHint: '',
    
    // 基础数据
    todayLearned: 0,
    reviewCount: 0,
    showWelcome: false
  },

  onLoad() {
    this.initPoeticData()
    this.checkFirstVisit()
    this.loadData()
  },

  onShow() {
    this.loadData()
    this.updateGhostWords()
  },

  onPullDownRefresh() {
    this.loadData()
    wx.stopPullDownRefresh()
  },

  // 初始化诗意化数据
  initPoeticData() {
    const hour = new Date().getHours()
    const now = new Date()
    
    // 设置时间段
    let timeKey = 'night'
    let poeticTime = '深夜'
    if (hour >= 5 && hour < 7) {
      timeKey = 'dawn'
      poeticTime = '黎明'
    } else if (hour >= 7 && hour < 11) {
      timeKey = 'morning'
      poeticTime = '清晨'
    } else if (hour >= 11 && hour < 14) {
      timeKey = 'noon'
      poeticTime = '正午'
    } else if (hour >= 14 && hour < 18) {
      timeKey = 'afternoon'
      poeticTime = '午后'
    } else if (hour >= 18 && hour < 22) {
      timeKey = 'evening'
      poeticTime = '黄昏'
    }
    
    // 随机选择问候语
    const greetings = poeticGreetings[timeKey]
    const poeticGreeting = greetings[Math.floor(Math.random() * greetings.length)]
    
    // 日期
    const month = now.getMonth() + 1
    const date = now.getDate()
    const days = ['周日', '周一', '周二', '周三', '周四', '周五', '周六']
    const day = days[now.getDay()]
    const todayDate = `${month}月${date}日 ${day}`
    
    // 简化农历（实际应用需要农历库）
    const lunarDate = `农历${lunarDays[date % 30]}`
    
    // 每日偶遇句子
    const sentenceIndex = (now.getDate() + now.getMonth() * 31) % dailySentences.length
    const dailySentence = {
      ...dailySentences[sentenceIndex],
      time: `${hour.toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}`
    }
    
    this.setData({
      poeticTime,
      poeticGreeting,
      lunarDate,
      todayDate,
      dailySentence
    })
  },

  // 生成记忆花园数据
  generateMemoryGarden(wordbook) {
    const masteryStats = storage.getMasteryStats()
    const reviewWords = srs.getWordsForReview(wordbook)
    
    // 获取今日盛开的单词（来自复习）
    const bloomingWords = wx.getStorageSync('bloomingWords') || []
    const today = new Date().toDateString()
    const todayBloomCount = bloomingWords.filter(w => {
      const bloomDate = new Date(w.bloomDate)
      return bloomDate.toDateString() === today
    }).length
    
    const bloomCount = masteryStats.mastered || 0
    const growCount = wordbook.length - masteryStats.mastered - reviewWords.length
    const witherCount = reviewWords.length
    
    // 生成植物可视化数据
    const plants = []
    const total = Math.min(wordbook.length, 12)
    
    for (let i = 0; i < total; i++) {
      let state = 'growing'
      if (i < bloomCount / Math.max(wordbook.length, 1) * total) {
        state = 'blooming'
      } else if (i >= total - witherCount / Math.max(wordbook.length, 1) * total) {
        state = 'withering'
      }
      
      plants.push({
        id: i,
        state,
        x: 10 + (i / total) * 80,
        height: state === 'blooming' ? 70 : state === 'growing' ? 50 : 30
      })
    }
    
    // 花园提示语
    let hints = [
      '每一朵花都是一次相遇',
      '有些记忆正在等待被唤醒',
      '你的花园里，有新的变化',
      '遗忘是另一种形式的记住'
    ]
    
    // 如果有今日新盛开的单词，显示特殊提示
    if (todayBloomCount > 0) {
      hints = [
        `今日有${todayBloomCount}朵新花盛开`,
        '温故知新，花开满园',
        '复习让记忆绽放'
      ]
    }
    
    this.setData({
      memoryPlants: plants,
      gardenHint: hints[Math.floor(Math.random() * hints.length)],
      bloomCount: bloomCount + todayBloomCount,
      growCount,
      witherCount,
      todayBloomCount
    })
  },

  // 更新语言幽灵
  updateGhostWords() {
    const wordbook = storage.getAllWords()
    const learnedWords = wordbook.filter(w => w.learned).slice(-8)
    
    const ghosts = learnedWords.map((word, index) => ({
      word: word.word,
      meaning: word.meaning,
      opacity: 0.3 + Math.random() * 0.4,
      offset: (Math.random() - 0.5) * 40,
      rotate: (Math.random() - 0.5) * 10,
      showHint: false
    }))
    
    this.setData({ ghostWords: ghosts })
  },

  // 点击幽灵词
  recallWord(e) {
    const { word } = e.currentTarget.dataset
    const { ghostWords } = this.data
    
    const updated = ghostWords.map(g => ({
      ...g,
      showHint: g.word === word ? !g.showHint : g.showHint
    }))
    
    this.setData({ ghostWords: updated })
  },

  // 朗读句子
  readSentence() {
    const { dailySentence } = this.data
    if (dailySentence) {
      wx.showToast({
        title: '朗读中...',
        icon: 'none'
      })
      // 这里可以接入TTS
    }
  },

  checkFirstVisit() {
    const hasVisited = wx.getStorageSync('hasVisited')
    if (!hasVisited) {
      this.setData({ showWelcome: true })
      wx.setStorageSync('hasVisited', true)
    }
  },

  loadData() {
    const settings = storage.getSettings()
    const wordbook = storage.getAllWords()
    const todayRecord = storage.getTodayRecord()
    const reviewWords = srs.getWordsForReview(wordbook)
    
    // 入口提示语
    const learnHints = [
      '去遇见一些陌生的词汇',
      '新的单词正在等待被发现',
      '每一次探索都是一次冒险'
    ]
    
    const reviewHints = reviewWords.length > 0
      ? [`${reviewWords.length} 个记忆正在褪色`, '有些相遇值得再次回味', '遗忘之前，再看一眼']
      : ['所有的记忆都还很新鲜', '今天没有需要浇灌的记忆', '你的花园一切安好']
    
    const dialogueHints = [
      '和一个耐心的倾听者对话',
      '把学到的词用起来',
      '语言是在对话中活起来的'
    ]
    
    this.setData({
      todayLearned: todayRecord.wordCount || 0,
      reviewCount: reviewWords.length,
      learnHint: learnHints[Math.floor(Math.random() * learnHints.length)],
      reviewHint: reviewHints[Math.floor(Math.random() * reviewHints.length)],
      dialogueHint: dialogueHints[Math.floor(Math.random() * dialogueHints.length)]
    })
    
    // 生成记忆花园
    this.generateMemoryGarden(wordbook)
  },

  hideWelcome() {
    this.setData({ showWelcome: false })
  },

  goToStudy() {
    wx.switchTab({ url: '/pages/study/study' })
  },

  goToAI() {
    wx.switchTab({ url: '/pages/ai-assistant/ai-assistant' })
  },

  onShareAppMessage() {
    const { poeticGreeting } = this.data
    return {
      title: `${poeticGreeting} —— 来探索语言的秘密`,
      path: '/pages/index/index'
    }
  }
})
