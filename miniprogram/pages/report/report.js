// 报告页面的诗句
const reportVerses = [
  '学而不思则罔，思而不学则殆',
  '温故而知新，可以为师矣',
  '不积跬步，无以至千里',
  '书山有路勤为径，学海无涯苦作舟',
  '千里之行，始于足下',
  '博观而约取，厚积而薄发'
]

Page({
  data: {
    reportType: 'weekly',
    dateRange: '',
    randomVerse: '',
    stats: {
      totalDays: 0,
      totalWords: 0,
      totalReviews: 0,
      totalDialogues: 0,
      totalDuration: 0,
      avgWordsPerDay: 0,
      masteryRate: 0
    },
    dailyData: [],
    weeklyData: [],
    monthlyData: [],
    masteryDistribution: [],
    weakWords: [],
    recommendations: [],
    trend: 'stable'
  },

  onLoad(options) {
    const type = options.type || 'weekly'
    this.setData({ 
      reportType: type,
      randomVerse: reportVerses[Math.floor(Math.random() * reportVerses.length)]
    })
    this.generateReport(type)
  },

  generateReport(type) {
    const dateRange = this.getDateRange(type)
    this.setData({ dateRange })
    
    this.calculateStats(type)
    this.generateChartData(type)
    this.analyzeMastery()
    this.findWeakWords()
    this.generateRecommendations()
  },

  getDateRange(type) {
    const now = new Date()
    const formatDate = (date) => `${date.getMonth() + 1}/${date.getDate()}`
    
    if (type === 'daily') {
      return formatDate(now)
    } else if (type === 'weekly') {
      const start = new Date(now)
      start.setDate(start.getDate() - 6)
      return `${formatDate(start)} - ${formatDate(now)}`
    } else {
      const start = new Date(now)
      start.setDate(start.getDate() - 29)
      return `${formatDate(start)} - ${formatDate(now)}`
    }
  },

  calculateStats(type) {
    const learningRecords = wx.getStorageSync('learningRecords') || []
    const wordbook = wx.getStorageSync('wordbook') || []
    const now = new Date()
    let days = type === 'daily' ? 1 : (type === 'weekly' ? 7 : 30)
    
    let totalWords = 0
    let totalReviews = 0
    let totalDialogues = 0
    let totalDuration = 0
    let activeDays = 0
    
    for (let i = 0; i < days; i++) {
      const date = new Date(now)
      date.setDate(date.getDate() - i)
      const dateStr = date.toDateString()
      const record = learningRecords.find(r => r.date === dateStr)
      
      if (record) {
        totalWords += record.wordCount || 0
        totalReviews += record.reviewCount || 0
        totalDialogues += record.dialogueCount || 0
        totalDuration += record.duration || 0
        if (record.wordCount > 0 || record.reviewCount > 0) {
          activeDays++
        }
      }
    }
    
    const masteredWords = wordbook.filter(w => (w.masteryLevel || 0) >= 4).length
    const masteryRate = wordbook.length > 0 ? Math.round((masteredWords / wordbook.length) * 100) : 0
    
    this.setData({
      stats: {
        totalDays: activeDays,
        totalWords,
        totalReviews,
        totalDialogues,
        totalDuration,
        avgWordsPerDay: activeDays > 0 ? Math.round(totalWords / activeDays) : 0,
        masteryRate
      }
    })
  },

  generateChartData(type) {
    const learningRecords = wx.getStorageSync('learningRecords') || []
    const now = new Date()
    
    const settings = wx.getStorageSync('settings') || {}
    const dailyGoal = settings.dailyGoal || 20
    
    let chartData = []
    let maxCount = 0
    
    if (type === 'daily') {
      // 日报：显示今天数据
      const today = now.toDateString()
      const record = learningRecords.find(r => r.date === today) || {}
      chartData = [{
        date: '今日',
        wordCount: record.wordCount || 0,
        reviewCount: record.reviewCount || 0,
        total: (record.wordCount || 0) + (record.reviewCount || 0)
      }]
      maxCount = Math.max(chartData[0].total, dailyGoal)
    } else if (type === 'weekly') {
      // 周报：显示最近7天数据
      for (let i = 6; i >= 0; i--) {
        const date = new Date(now)
        date.setDate(date.getDate() - i)
        const dateStr = date.toDateString()
        const record = learningRecords.find(r => r.date === dateStr) || {}
        
        const wordCount = record.wordCount || 0
        const reviewCount = record.reviewCount || 0
        const total = wordCount + reviewCount
        
        if (total > maxCount) maxCount = total
        
        chartData.push({
          date: `${date.getMonth() + 1}/${date.getDate()}`,
          day: ['日', '一', '二', '三', '四', '五', '六'][date.getDay()],
          wordCount: wordCount,
          reviewCount: reviewCount,
          total: total
        })
      }
      maxCount = Math.max(maxCount, dailyGoal)
    } else {
      // 月报：显示最近12个月的数据
      chartData = this.generateMonthlyData(learningRecords, now)
      maxCount = Math.max(...chartData.map(m => m.total), dailyGoal * 30)
    }
    
    // 计算百分比（基于最大值）
    chartData.forEach(item => {
      item.wordPercent = maxCount > 0 ? Math.round((item.wordCount / maxCount) * 100) : 0
      item.reviewPercent = maxCount > 0 ? Math.round((item.reviewCount / maxCount) * 100) : 0
    })
    
    this.setData({ 
      dailyData: type !== 'monthly' ? chartData : [],
      monthlyData: type === 'monthly' ? chartData : [],
      maxCount 
    })
    
    const trend = this.analyzeTrend(chartData)
    this.setData({ trend })
  },

  generateMonthlyData(learningRecords, now) {
    const monthlyData = []
    
    for (let i = 11; i >= 0; i--) {
      const date = new Date(now)
      date.setMonth(date.getMonth() - i)
      
      const year = date.getFullYear()
      const month = date.getMonth()
      const monthNames = ['1月', '2月', '3月', '4月', '5月', '6月', '7月', '8月', '9月', '10月', '11月', '12月']
      
      // 计算该月的总学习量
      let wordCount = 0
      let reviewCount = 0
      
      learningRecords.forEach(record => {
        const recordDate = new Date(record.date)
        if (recordDate.getFullYear() === year && recordDate.getMonth() === month) {
          wordCount += record.wordCount || 0
          reviewCount += record.reviewCount || 0
        }
      })
      
      monthlyData.push({
        date: monthNames[month],
        fullDate: `${year}年${monthNames[month]}`,
        wordCount: wordCount,
        reviewCount: reviewCount,
        total: wordCount + reviewCount
      })
    }
    
    return monthlyData
  },

  analyzeTrend(dailyData) {
    if (dailyData.length < 3) return 'stable'
    
    const recent = dailyData.slice(-3).reduce((sum, d) => sum + d.total, 0)
    const earlier = dailyData.slice(0, 3).reduce((sum, d) => sum + d.total, 0)
    
    if (recent > earlier * 1.2) return 'up'
    if (recent < earlier * 0.8) return 'down'
    return 'stable'
  },

  analyzeMastery() {
    const wordbook = wx.getStorageSync('wordbook') || []
    const total = wordbook.length || 1
    
    const distribution = [
      { level: '未触及', count: 0, color: '#C4B498', percent: 0 },
      { level: '初相识', count: 0, color: '#D4A574', percent: 0 },
      { level: '渐熟悉', count: 0, color: '#7D9B76', percent: 0 },
      { level: '心领神会', count: 0, color: '#A0522D', percent: 0 }
    ]
    
    wordbook.forEach(word => {
      const level = word.masteryLevel || 0
      if (level === 0) distribution[0].count++
      else if (level <= 2) distribution[1].count++
      else if (level <= 3) distribution[2].count++
      else distribution[3].count++
    })
    
    // 计算百分比
    distribution.forEach(item => {
      item.percent = Math.round((item.count / total) * 100)
    })
    
    this.setData({ masteryDistribution: distribution })
  },

  findWeakWords() {
    const wordbook = wx.getStorageSync('wordbook') || []
    
    const weakWords = wordbook
      .filter(w => (w.masteryLevel || 0) > 0 && (w.masteryLevel || 0) < 4)
      .sort((a, b) => {
        const aReview = a.reviewCount || 0
        const bReview = b.reviewCount || 0
        if (aReview !== bReview) return bReview - aReview
        return (a.masteryLevel || 0) - (b.masteryLevel || 0)
      })
      .slice(0, 10)
      .map(w => ({
        word: w.word,
        meaning: w.meaning,
        masteryLevel: w.masteryLevel || 0,
        reviewCount: w.reviewCount || 0
      }))
    
    this.setData({ weakWords })
  },

  generateRecommendations() {
    const recommendations = []
    const { stats, weakWords, trend } = this.data
    const settings = wx.getStorageSync('settings') || {}
    const dailyGoal = settings.dailyGoal || 20
    
    if (stats.totalWords < dailyGoal * 0.5) {
      recommendations.push({
        type: 'study',
        icon: '✦',
        title: '当勤探索',
        desc: `今日探索未足，宜再寻${dailyGoal - stats.totalWords}词`
      })
    }
    
    if (weakWords.length > 0) {
      recommendations.push({
        type: 'review',
        icon: '◈',
        title: '温故知新',
        desc: `${weakWords.length}枚词汇待琢磨`
      })
    }
    
    if (stats.totalDialogues < 3) {
      recommendations.push({
        type: 'dialogue',
        icon: '❋',
        title: '对谈练习',
        desc: '言语之道，在于多用'
      })
    }
    
    if (trend === 'down') {
      recommendations.push({
        type: 'motivation',
        icon: '◉',
        title: '持之以恒',
        desc: '学如逆水行舟，不进则退'
      })
    } else if (trend === 'up') {
      recommendations.push({
        type: 'praise',
        icon: '✶',
        title: '渐入佳境',
        desc: '日积月累，终有所成'
      })
    }
    
    if (stats.masteryRate < 30) {
      recommendations.push({
        type: 'mastery',
        icon: '◎',
        title: '深耕细作',
        desc: '旧词新温，方能铭记'
      })
    }
    
    this.setData({ recommendations })
  },

  switchReportType(e) {
    const type = e.currentTarget.dataset.type
    this.setData({ reportType: type })
    this.generateReport(type)
  },

  goToStudy() {
    wx.switchTab({ url: '/pages/study/study' })
  },

  goToWordbook() {
    wx.switchTab({ url: '/pages/wordbook/wordbook' })
  },

  goToAI() {
    wx.switchTab({ url: '/pages/ai-assistant/ai-assistant' })
  },

  reviewWeakWord(e) {
    const word = e.currentTarget.dataset.word
    wx.showModal({
      title: word,
      content: '是否立即复习这个单词？',
      success: (res) => {
        if (res.confirm) {
          wx.switchTab({ url: '/pages/study/study' })
        }
      }
    })
  },

  shareReport() {
    wx.showShareMenu({
      withShareTicket: true,
      menus: ['shareAppMessage', 'shareTimeline']
    })
  },

  onShareAppMessage() {
    return {
      title: '我的学习报告',
      path: '/pages/index/index'
    }
  }
})
