const storage = require('./utils/storage.js')
const srs = require('./utils/srs.js')

App({
  onLaunch() {
    // 初始化云开发
    if (!wx.cloud) {
      console.error('请使用 2.2.3 或以上的基础库以使用云能力')
    } else {
      // 使用默认环境或指定环境ID
      try {
        wx.cloud.init({
          env: wx.cloud.DYNAMIC_CURRENT_ENV, // 使用当前环境
          traceUser: true
        })
        console.log('云开发初始化成功')
      } catch (err) {
        console.error('云开发初始化失败:', err)
      }
    }
    
    storage.initStorage()
    this.checkLoginStatus()
    this.checkNewDay()
  },

  onShow() {
    this.updateGlobalData()
  },

  checkLoginStatus() {
    const userInfo = storage.getUserInfo()
    if (userInfo) {
      this.globalData.userInfo = userInfo
      this.globalData.isLoggedIn = true
    }
  },

  checkNewDay() {
    const today = storage.getTodayDateString()
    const lastLoginDate = storage.getStorage('lastLoginDate')
    
    if (lastLoginDate !== today) {
      storage.setStorage('lastLoginDate', today)
      this.onNewDay()
    }
  },

  onNewDay() {
    console.log('新的一天开始了！')
    this.updateGlobalData()
  },

  updateGlobalData() {
    const wordbook = storage.getWordbook()
    const settings = storage.getSettings()
    const todayRecord = storage.getTodayRecord()
    const streak = storage.getStudyStreak()
    
    this.globalData.wordbookCount = wordbook.length
    this.globalData.studyStreak = streak
    this.globalData.todayStats = todayRecord
    this.globalData.settings = settings
  },

  login(callback) {
    const that = this
    
    // 显示加载
    wx.showLoading({ title: '登录中...', mask: true })
    
    // 获取微信用户信息
    wx.getUserProfile({
      desc: '用于完善用户资料',
      success(profileRes) {
        const wxUserInfo = profileRes.userInfo
        
        // 调用登录云函数
        wx.cloud.callFunction({
          name: 'login',
          data: {
            action: 'login',
            userInfo: {
              nickname: wxUserInfo.nickName,
              avatar: wxUserInfo.avatarUrl
            }
          }
        }).then(res => {
          wx.hideLoading()
          
          if (res.result.code === 0) {
            const userData = res.result.data
            const userInfo = {
              userId: userData.userId,
              openid: userData.openid,
              nickname: userData.nickname,
              avatar: userData.avatar,
              level: userData.level,
              dailyGoal: userData.dailyGoal,
              isNewUser: userData.isNewUser,
              loginTime: new Date().toISOString()
            }
            
            // 保存到本地存储
            storage.saveUserInfo(userInfo)
            
            // 同步用户设置
            const settings = storage.getSettings()
            settings.level = userData.level
            settings.dailyGoal = userData.dailyGoal
            storage.saveSettings(settings)
            
            // 更新全局数据
            that.globalData.userInfo = userInfo
            that.globalData.isLoggedIn = true
            
            wx.showToast({ 
              title: userData.isNewUser ? '欢迎新用户' : '登录成功', 
              icon: 'success' 
            })
            
            if (callback) callback(true, userInfo)
          } else {
            console.error('登录失败:', res.result.message)
            wx.showToast({ title: '登录失败', icon: 'none' })
            if (callback) callback(false, null)
          }
        }).catch(err => {
          wx.hideLoading()
          console.error('登录调用失败:', err)
          wx.showToast({ title: '登录失败', icon: 'none' })
          if (callback) callback(false, null)
        })
      },
      fail(err) {
        wx.hideLoading()
        console.log('用户拒绝授权', err)
        wx.showToast({ title: '需要授权才能登录', icon: 'none' })
        if (callback) callback(false, null)
      }
    })
  },

  /**
   * 更新用户昵称和头像
   * @param {object} userProfile - 用户微信资料
   * @param {function} callback - 回调函数
   */
  updateUserProfile(userProfile, callback) {
    const that = this
    
    if (!this.globalData.isLoggedIn) {
      if (callback) callback(false, '用户未登录')
      return
    }
    
    wx.cloud.callFunction({
      name: 'login',
      data: {
        action: 'updateUserInfo',
        userInfo: {
          nickname: userProfile.nickName,
          avatar: userProfile.avatarUrl
        }
      }
    }).then(res => {
      if (res.result.code === 0) {
        // 更新本地存储
        const userInfo = storage.getUserInfo()
        userInfo.nickname = userProfile.nickName
        userInfo.avatar = userProfile.avatarUrl
        storage.saveUserInfo(userInfo)
        
        // 更新全局数据
        that.globalData.userInfo = userInfo
        
        if (callback) callback(true, null)
      } else {
        if (callback) callback(false, res.result.message)
      }
    }).catch(err => {
      console.error('更新用户信息失败:', err)
      if (callback) callback(false, err.message)
    })
  },

  logout() {
    this.globalData.userInfo = null
    this.globalData.isLoggedIn = false
    storage.setStorage('userInfo', null)
  },

  getStudyStreak() {
    return storage.getStudyStreak()
  },

  getTodayStats() {
    return storage.getTodayRecord()
  },

  updateTodayStats(field, increment) {
    return storage.updateTodayRecord(field, increment)
  },

  getLearningProgress() {
    const wordbook = storage.getWordbook()
    const settings = storage.getSettings()
    return srs.getLearningProgress(wordbook, settings.dailyGoal)
  },

  getStudyRecommendation() {
    const wordbook = storage.getWordbook()
    const settings = storage.getSettings()
    return srs.getStudyRecommendation(wordbook, settings.dailyGoal)
  },

  getWordsForReview() {
    const wordbook = storage.getWordbook()
    return srs.getWordsForReview(wordbook)
  },

  getNewWords(limit) {
    const wordbook = storage.getWordbook()
    return srs.getNewWords(wordbook, limit)
  },

  getMasteryStats() {
    return storage.getMasteryStats()
  },

  getWeekData() {
    return storage.getWeekData()
  },

  showToast(title, icon = 'none', duration = 2000) {
    wx.showToast({ title, icon, duration })
  },

  showLoading(title = '加载中...') {
    wx.showLoading({ title, mask: true })
  },

  hideLoading() {
    wx.hideLoading()
  },

  showConfirm(title, content, callback) {
    wx.showModal({
      title,
      content,
      success: (res) => {
        if (callback) callback(res.confirm)
      }
    })
  },

  navigateTo(url) {
    wx.navigateTo({ url }).catch(() => {
      wx.switchTab({ url })
    })
  },

  globalData: {
    userInfo: null,
    isLoggedIn: false,
    studyStreak: 0,
    todayStats: null,
    wordbookCount: 0,
    settings: null
  }
})
