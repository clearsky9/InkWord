Page({
  data: {
    settings: {
      dailyGoal: 20,
      dailyDuration: 30,
      reminderEnabled: false,
      reminderTime: '09:00',
      language: 'en',
      level: 'intermediate',
      accent: 'us'
    },
    languages: [
      { name: '英语', value: 'en' },
      { name: '日语', value: 'ja' },
      { name: '韩语', value: 'ko' }
    ],
    languageIndex: 0,
    levels: [
      { name: '初级', value: 'beginner' },
      { name: '中级', value: 'intermediate' },
      { name: '高级', value: 'advanced' }
    ],
    levelIndex: 1,
    accents: [
      { name: '美式发音', value: 'us' },
      { name: '英式发音', value: 'uk' }
    ],
    accentIndex: 0
  },

  onLoad() {
    this.loadSettings()
  },

  loadSettings() {
    const settings = wx.getStorageSync('settings') || {}
    const mergedSettings = { ...this.data.settings, ...settings }
    const languageIndex = this.data.languages.findIndex(l => l.value === mergedSettings.language)
    const levelIndex = this.data.levels.findIndex(l => l.value === mergedSettings.level)
    const accentIndex = this.data.accents.findIndex(a => a.value === mergedSettings.accent)

    this.setData({
      settings: mergedSettings,
      languageIndex: languageIndex >= 0 ? languageIndex : 0,
      levelIndex: levelIndex >= 0 ? levelIndex : 1,
      accentIndex: accentIndex >= 0 ? accentIndex : 0
    })
  },

  saveSettings() {
    wx.setStorageSync('settings', this.data.settings)
  },

  adjustGoal(e) {
    const action = e.currentTarget.dataset.action
    let dailyGoal = this.data.settings.dailyGoal
    if (action === 'increase' && dailyGoal < 100) {
      dailyGoal += 5
    } else if (action === 'decrease' && dailyGoal > 5) {
      dailyGoal -= 5
    }
    this.setData({ 'settings.dailyGoal': dailyGoal })
    this.saveSettings()
  },

  adjustDuration(e) {
    const action = e.currentTarget.dataset.action
    let dailyDuration = this.data.settings.dailyDuration
    if (action === 'increase' && dailyDuration < 120) {
      dailyDuration += 10
    } else if (action === 'decrease' && dailyDuration > 10) {
      dailyDuration -= 10
    }
    this.setData({ 'settings.dailyDuration': dailyDuration })
    this.saveSettings()
  },

  toggleReminder(e) {
    this.setData({ 'settings.reminderEnabled': e.detail.value })
    this.saveSettings()
  },

  onTimeChange(e) {
    this.setData({ 'settings.reminderTime': e.detail.value })
    this.saveSettings()
  },

  onLanguageChange(e) {
    const index = parseInt(e.detail.value)
    this.setData({ languageIndex: index, 'settings.language': this.data.languages[index].value })
    this.saveSettings()
  },

  onLevelChange(e) {
    const index = parseInt(e.detail.value)
    this.setData({ levelIndex: index, 'settings.level': this.data.levels[index].value })
    this.saveSettings()
  },

  onAccentChange(e) {
    const index = parseInt(e.detail.value)
    this.setData({ accentIndex: index, 'settings.accent': this.data.accents[index].value })
    this.saveSettings()
  },

  exportData() {
    const wordbook = wx.getStorageSync('wordbook') || []
    const learningRecords = wx.getStorageSync('learningRecords') || []
    const data = { wordbook, learningRecords, exportDate: new Date().toISOString() }
    wx.setClipboardData({
      data: JSON.stringify(data, null, 2),
      success: () => { wx.showToast({ title: '数据已复制', icon: 'success' }) }
    })
  },

  clearData() {
    wx.showModal({
      title: '确认清除',
      content: '确定要清除所有学习数据吗？此操作不可恢复！',
      confirmColor: '#f44336',
      success: (res) => {
        if (res.confirm) {
          wx.clearStorageSync()
          wx.showToast({ title: '数据已清除', icon: 'success' })
          setTimeout(() => { wx.reLaunch({ url: '/pages/index/index' }) }, 1500)
        }
      }
    })
  },

  showPrivacy() {
    wx.showModal({ title: '隐私政策', content: '我们重视您的隐私保护。您的学习数据仅存储在本地设备上，不会上传到服务器。我们不会收集、使用或分享您的个人信息。', showCancel: false })
  },

  showTerms() {
    wx.showModal({ title: '用户协议', content: '欢迎使用AI辅助外语学习系统。本应用仅供学习交流使用，请勿用于商业用途。使用本应用即表示您同意遵守相关法律法规。', showCancel: false })
  }
})
