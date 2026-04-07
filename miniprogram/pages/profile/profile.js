// 我的页面 - 墨言风格
Page({
  data: {
    userInfo: { nickname: '', avatar: '' },
    userLevel: 1,
    levelText: '中级',
    dailyGoal: 20,
    todayLearned: 0,
    todayProgress: 0,
    stats: { totalWords: 0, masteredWords: 0, streakDays: 0, totalDialogues: 0 },
    weekData: [],
    recommendations: [],
    showLoginTip: false,
    // 编辑昵称相关
    showNicknameModal: false,
    tempNickname: ''
  },

  onLoad() {
    this.loadUserInfo()
    this.loadStats()
    this.loadWeekData()
    this.generateRecommendations()
  },

  onShow() {
    this.loadUserInfo()
    this.loadStats()
    this.loadSettings()
    this.generateRecommendations()
  },

  loadUserInfo() {
    const userInfo = wx.getStorageSync('userInfo')
    const settings = wx.getStorageSync('settings') || {}
    
    if (userInfo && userInfo.userId) {
      const levelMap = {
        'beginner': '初级',
        'intermediate': '中级',
        'advanced': '高级'
      }
      
      this.setData({ 
        userInfo: { 
          nickname: userInfo.nickname || '学习者',
          avatar: userInfo.avatar || ''
        },
        showLoginTip: false,
        levelText: levelMap[settings.level] || '中级'
      })
    } else {
      this.setData({ 
        userInfo: { nickname: '点击登录', avatar: '' }, 
        showLoginTip: true,
        levelText: '中级'
      })
    }
  },

  loadSettings() {
    const settings = wx.getStorageSync('settings') || {}
    this.setData({ dailyGoal: settings.dailyGoal || 20 })
  },

  loadStats() {
    const wordbook = wx.getStorageSync('wordbook') || []
    const aiRecords = wx.getStorageSync('aiRecords') || []
    const learningRecords = wx.getStorageSync('learningRecords') || []
    const today = new Date().toDateString()
    const todayRecord = learningRecords.find(r => r.date === today)
    const masteredWords = wordbook.filter(w => (w.masteryLevel || 0) >= 4).length

    let streakDays = 0
    const sortedRecords = learningRecords.sort((a, b) => new Date(b.date) - new Date(a.date))
    for (let i = 0; i < sortedRecords.length; i++) {
      const recordDate = new Date(sortedRecords[i].date)
      const expectedDate = new Date()
      expectedDate.setDate(expectedDate.getDate() - i)
      if (recordDate.toDateString() === expectedDate.toDateString()) {
        streakDays++
      } else {
        break
      }
    }

    const totalWords = wordbook.length
    const level = Math.floor(totalWords / 100) + 1

    this.setData({
      stats: {
        totalWords,
        masteredWords,
        streakDays: Math.max(streakDays, todayRecord ? 1 : 0),
        totalDialogues: aiRecords.length
      },
      userLevel: level,
      todayLearned: todayRecord?.wordCount || 0,
      todayProgress: Math.min(100, Math.round(((todayRecord?.wordCount || 0) / this.data.dailyGoal) * 100))
    })
  },

  loadWeekData() {
    const learningRecords = wx.getStorageSync('learningRecords') || []
    const days = ['日', '一', '二', '三', '四', '五', '六']
    const weekData = []
    const dailyGoal = this.data.dailyGoal || 20

    for (let i = 6; i >= 0; i--) {
      const date = new Date()
      date.setDate(date.getDate() - i)
      const dateStr = date.toDateString()
      const record = learningRecords.find(r => r.date === dateStr)
      const wordCount = record?.wordCount || 0
      weekData.push({
        day: days[date.getDay()],
        count: wordCount,
        percent: Math.min(100, Math.round((wordCount / dailyGoal) * 100))
      })
    }
    this.setData({ weekData })
  },

  generateRecommendations() {
    const recommendations = []
    const { stats, todayLearned, dailyGoal } = this.data
    const wordbook = wx.getStorageSync('wordbook') || []
    
    const reviewWords = wordbook.filter(w => {
      if (!w.nextReviewDate) return false
      return new Date(w.nextReviewDate) <= new Date()
    })
    
    if (reviewWords.length > 0) {
      recommendations.push({
        icon: '◈',
        title: '温习提醒',
        desc: `${reviewWords.length}词待温习`,
        action: 'review'
      })
    }
    
    if (todayLearned < dailyGoal) {
      recommendations.push({
        icon: '✦',
        title: '今日探索',
        desc: `尚需${dailyGoal - todayLearned}词`,
        action: 'study'
      })
    }
    
    const weakWords = wordbook.filter(w => (w.masteryLevel || 0) > 0 && (w.masteryLevel || 0) < 3)
    if (weakWords.length > 5) {
      recommendations.push({
        icon: '◎',
        title: '待琢之玉',
        desc: `${weakWords.length}词需打磨`,
        action: 'weak'
      })
    }
    
    if (stats.totalDialogues < 10) {
      recommendations.push({
        icon: '❋',
        title: '对谈练习',
        desc: '尝试情景对话',
        action: 'dialogue'
      })
    }

    this.setData({ recommendations: recommendations.slice(0, 3) })
  },

  handleRecommendation(e) {
    const action = e.currentTarget.dataset.action
    switch(action) {
      case 'review':
      case 'study':
        wx.switchTab({ url: '/pages/study/study' })
        break
      case 'weak':
        wx.switchTab({ url: '/pages/wordbook/wordbook' })
        break
      case 'dialogue':
        wx.switchTab({ url: '/pages/ai-assistant/ai-assistant' })
        break
    }
  },

  handleLogin() {
    const app = getApp()
    app.login((success, userInfo) => {
      if (success) {
        const settings = wx.getStorageSync('settings') || {}
        const levelMap = {
          'beginner': '初级',
          'intermediate': '中级',
          'advanced': '高级'
        }
        
        this.setData({ 
          userInfo: { 
            nickname: userInfo.nickname,
            avatar: userInfo.avatar || ''
          },
          showLoginTip: false,
          levelText: levelMap[settings.level] || '中级'
        })
        
        // 刷新页面数据
        this.loadStats()
        this.generateRecommendations()
      }
    })
  },

  handleLogout() {
    wx.showModal({
      title: '确认退出',
      content: '退出登录后将清除本地聊天记录和对话历史，确定要退出吗？',
      success: (res) => {
        if (res.confirm) {
          const app = getApp()
          
          // 先清除云端聊天记录
          wx.cloud.callFunction({
            name: 'chatMessages',
            data: { action: 'clear' }
          }).then(() => {
            console.log('云端聊天记录已清除')
          }).catch(err => {
            console.error('清除云端聊天记录失败:', err)
          })
          
          app.logout()
          
          // 清除本地聊天记录和对话历史
          wx.removeStorageSync('aiMessages')
          wx.removeStorageSync('dialogueHistory')
          wx.removeStorageSync('aiRecords')
          
          this.setData({
            userInfo: { nickname: '点击登录', avatar: '' },
            showLoginTip: true,
            levelText: '中级'
          })
          
          wx.showToast({ title: '已退出登录', icon: 'success' })
        }
      }
    })
  },

  goToSettings() {
    wx.navigateTo({ url: '/pages/settings/settings' })
  },

  goToReport(e) {
    const type = e.currentTarget.dataset.type || 'weekly'
    wx.navigateTo({ url: `/pages/report/report?type=${type}` })
  },

  showWordbooks() {
    wx.showModal({ title: '我的词库', content: '功能开发中，敬请期待！', showCancel: false })
  },

  showHistory() {
    wx.navigateTo({ url: '/pages/report/report?type=monthly' })
  },

  showFeedback() {
    wx.showModal({ title: '意见反馈', content: '如有问题或建议，请联系我们：feedback@example.com', showCancel: false })
  },

  showAbout() {
    wx.showModal({ title: '关于我们', content: '墨言 v1.0\n\n基于微信小程序的智能语言学习应用\n\n开发者：梁高观\n指导教师：李小亚', showCancel: false })
  },

  // ========== 编辑昵称相关方法 ==========
  editNickname() {
    if (this.data.showLoginTip) {
      wx.showToast({ title: '请先登录', icon: 'none' })
      return
    }
    this.setData({
      showNicknameModal: true,
      tempNickname: this.data.userInfo.nickname
    })
  },

  hideNicknameModal() {
    this.setData({ showNicknameModal: false })
  },

  onNicknameInput(e) {
    this.setData({ tempNickname: e.detail.value })
  },

  saveNickname() {
    const nickname = this.data.tempNickname.trim()
    if (!nickname) {
      wx.showToast({ title: '昵称不能为空', icon: 'none' })
      return
    }
    if (nickname.length > 20) {
      wx.showToast({ title: '昵称最多20个字符', icon: 'none' })
      return
    }

    wx.showLoading({ title: '保存中...', mask: true })

    wx.cloud.callFunction({
      name: 'login',
      data: {
        action: 'updateUserInfo',
        userInfo: { nickname: nickname }
      }
    }).then(res => {
      wx.hideLoading()
      if (res.result.code === 0) {
        // 更新本地存储
        const userInfo = wx.getStorageSync('userInfo') || {}
        userInfo.nickname = nickname
        wx.setStorageSync('userInfo', userInfo)

        // 更新页面数据
        this.setData({
          'userInfo.nickname': nickname,
          showNicknameModal: false
        })

        wx.showToast({ title: '修改成功', icon: 'success' })
      } else {
        wx.showToast({ title: '修改失败', icon: 'none' })
      }
    }).catch(err => {
      wx.hideLoading()
      console.error('修改昵称失败:', err)
      wx.showToast({ title: '修改失败', icon: 'none' })
    })
  }
})
