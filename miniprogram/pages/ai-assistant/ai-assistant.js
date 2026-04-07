const tts = require('../../utils/tts.js')
const asr = require('../../utils/asr.js')

const scenarios = {
  shopping: {
    name: '购物场景',
    hint: '你正在商店购物，AI扮演店员'
  },
  restaurant: {
    name: '餐厅场景',
    hint: '你正在餐厅用餐，AI扮演服务员'
  },
  travel: {
    name: '旅行场景',
    hint: '你正在机场/酒店，AI扮演工作人员'
  },
  interview: {
    name: '面试场景',
    hint: '你正在参加面试，AI扮演面试官'
  },
  hospital: {
    name: '看病场景',
    hint: '你正在医院就诊，AI扮演医生'
  },
  daily: {
    name: '日常场景',
    hint: '日常社交对话，AI扮演朋友'
  }
}

const grammarRules = [
  { pattern: /\b(am|is|are|was|were)\b/gi, name: 'be动词', desc: '表示状态或存在' },
  { pattern: /\b(have|has|had)\b/gi, name: 'have动词', desc: '表示拥有或完成' },
  { pattern: /\b(do|does|did)\b/gi, name: '助动词', desc: '用于疑问句或否定句' },
  { pattern: /\b(can|could|will|would|should|may|might)\b/gi, name: '情态动词', desc: '表示能力、意愿或可能性' },
  { pattern: /\b\w+ly\b/gi, name: '副词', desc: '修饰动词或形容词' },
  { pattern: /\b(the|a|an)\b/gi, name: '冠词', desc: '限定名词' },
  { pattern: /\b(in|on|at|to|for|with|by|from)\b/gi, name: '介词', desc: '表示位置或关系' }
]

Page({
  data: {
    currentMode: 'chat',
    messages: [],
    inputText: '',
    canSend: false,
    isLoading: false,
    scrollTo: '',

    currentScenario: null,
    scenarioInfo: {},
    scenarioMessages: [],
    scenarioInput: '',
    canSendScenario: false,
    sessionId: null,
    turnCount: 0,

    sentenceWord: '',
    canGenerate: false,
    sentenceMeaning: '',
    generatedSentences: [],
    grammarAnalysis: [],

    isRecording: false,
    showVoiceBtn: true,

    contextExpanded: false,
    contextParagraph: '',

    showHistory: false,
    dialogueHistory: [],

    showEvaluation: false,
    evaluationData: null
  },

  onLoad() {
    this.loadMessages()
    this.loadDialogueHistory()
    if (this.data.messages.length === 0) {
      this.addAIMessage('你好！我是你的AI语言学习助手，有什么可以帮助你的吗？')
    }
  },

  onShow() {
    this.loadDialogueHistory()
  },

  loadMessages() {
    const app = getApp()
    const isLoggedIn = app.globalData.isLoggedIn
    
    if (isLoggedIn) {
      // 已登录，从云端获取
      wx.cloud.callFunction({
        name: 'chatMessages',
        data: { action: 'get' }
      }).then(res => {
        if (res.result.code === 0 && res.result.data.messages) {
          this.setData({ messages: res.result.data.messages })
        } else {
          this.setData({ messages: [] })
        }
      }).catch(err => {
        console.error('获取聊天记录失败:', err)
        // 失败时从本地获取
        const localMessages = wx.getStorageSync('aiMessages') || []
        this.setData({ messages: localMessages })
      })
    } else {
      // 未登录，从本地获取
      const messages = wx.getStorageSync('aiMessages') || []
      this.setData({ messages })
    }
  },

  saveMessages() {
    const app = getApp()
    const isLoggedIn = app.globalData.isLoggedIn
    
    // 始终保存到本地
    wx.setStorageSync('aiMessages', this.data.messages)
    
    // 已登录时同步到云端
    if (isLoggedIn) {
      wx.cloud.callFunction({
        name: 'chatMessages',
        data: {
          action: 'save',
          data: { messages: this.data.messages }
        }
      }).catch(err => {
        console.error('保存聊天记录到云端失败:', err)
      })
    }
  },

  loadDialogueHistory() {
    const dialogueHistory = wx.getStorageSync('dialogueHistory') || []
    this.setData({ dialogueHistory })
  },

  saveDialogueHistory() {
    wx.setStorageSync('dialogueHistory', this.data.dialogueHistory)
  },

  switchMode(e) {
    const mode = e.currentTarget.dataset.mode
    this.setData({ currentMode: mode })
  },

  onInputChange(e) {
    const text = e.detail.value
    this.setData({ 
      inputText: text,
      canSend: text.trim().length > 0
    })
  },

  sendMessage() {
    const text = this.data.inputText.trim()
    if (!text) return

    this.addUserMessage(text)
    this.setData({ inputText: '', isLoading: true })

    this.callAIChat(text)
  },

  callAIChat(text, useFallback = false) {
    if (useFallback) {
      const fallbackResponse = this.getFallbackResponse(text)
      this.addAIMessage(fallbackResponse)
      this.setData({ isLoading: false })
      return
    }

    // 如果没有 sessionId，先创建会话
    if (!this.data.sessionId) {
      this.createGeneralSession(text)
      return
    }

    wx.cloud.callFunction({
      name: 'chatWithAI',
      data: {
        action: 'chat',
        sessionId: this.data.sessionId,
        userInput: text,
        scenario: 'daily'
      }
    }).then(res => {
      console.log('AI响应:', res.result)
      if (!res.result) {
        console.error('响应为空，使用本地回复')
        this.callAIChat(text, true)
        return
      }
      if (res.result.code === 0) {
        this.addAIMessage(res.result.data.reply)
      } else if (res.result.code === 404) {
        // 会话不存在，重置 sessionId 并创建新会话
        this.setData({ sessionId: null })
        this.createGeneralSession(text)
      } else if (res.result.code === 401) {
        this.addAIMessage('会话已过期，请重新开始对话。')
        this.setData({ sessionId: null, isLoading: false })
      } else if (res.result.code === 400) {
        this.addAIMessage(res.result.message || '输入有误，请重试。')
        this.setData({ isLoading: false })
      } else if (res.result.code === 500) {
        console.error('服务器错误，使用本地回复')
        this.callAIChat(text, true)
      } else {
        console.error('AI响应错误:', res.result)
        this.callAIChat(text, true)
      }
    }).catch(err => {
      console.error('AI对话失败，使用本地回复:', err)
      this.callAIChat(text, true)
    })
  },

  createGeneralSession(text, useFallback = false) {
    if (useFallback) {
      const fallbackResponse = this.getFallbackResponse(text)
      this.addAIMessage(fallbackResponse)
      this.setData({ isLoading: false })
      return
    }

    wx.cloud.callFunction({
      name: 'chatWithAI',
      data: {
        action: 'create',
        scenario: 'daily'
      }
    }).then(res => {
      console.log('创建会话响应:', res.result)
      if (!res.result) {
        console.error('创建会话响应为空，使用本地回复')
        this.createGeneralSession(text, true)
        return
      }
      if (res.result.code === 0) {
        this.setData({
          sessionId: res.result.data.sessionId
        })
        this.callAIChat(text)
      } else {
        console.error('创建会话失败:', res.result.message)
        this.createGeneralSession(text, true)
      }
    }).catch(err => {
      console.error('创建会话失败，使用本地回复:', err)
      this.createGeneralSession(text, true)
    })
  },

  getFallbackResponse(question) {
    question = question.toLowerCase()
    
    if (question.includes('记忆单词') || question.includes('背单词')) {
      return '记忆单词的有效方法：\n1. 重复记忆法：定期复习\n2. 联想记忆法：将单词与图像联系\n3. 语境记忆法：在句子中学习\n4. 词根词缀法：通过构词法记忆\n5. 间隔重复：使用艾宾浩斯遗忘曲线'
    } else if (question.includes('发音')) {
      return '提高发音的建议：\n1. 多听标准发音\n2. 录音对比自己的发音\n3. 学习国际音标\n4. 注意语调和重音\n5. 多做口语练习'
    } else if (question.includes('造句')) {
      return '请切换到"造句"模式，告诉我你想造句的单词，我会为你生成多个例句。'
    } else if (question.includes('你好') || question.includes('hi') || question.includes('hello')) {
      return '你好！很高兴为你服务，有什么语言学习方面的问题可以问我。'
    } else {
      return '这是一个很好的问题！建议你：\n1. 查阅权威词典\n2. 结合语境理解\n3. 多做练习巩固\n\n如有具体问题，随时告诉我！'
    }
  },

  sendQuickQuestion(e) {
    const question = e.currentTarget.dataset.question
    this.setData({ inputText: question })
    this.sendMessage()
  },

  addUserMessage(content) {
    const newMessage = {
      type: 'user',
      content,
      time: new Date().toLocaleTimeString()
    }
    const messages = [...this.data.messages, newMessage]
    this.setData({ 
      messages, 
      scrollTo: 'msg-' + (messages.length - 1)
    })
    this.saveMessages()
  },

  addAIMessage(content) {
    const newMessage = {
      type: 'ai',
      content,
      time: new Date().toLocaleTimeString()
    }
    const messages = [...this.data.messages, newMessage]
    this.setData({ 
      messages, 
      scrollTo: 'msg-' + (messages.length - 1)
    })
    this.saveMessages()
    this.recordDialogue()
  },

  recordDialogue() {
    const aiRecords = wx.getStorageSync('aiRecords') || []
    aiRecords.push({
      time: new Date().toLocaleString()
    })
    wx.setStorageSync('aiRecords', aiRecords)
  },

  startVoiceInput() {
    const that = this
    this.setData({ isRecording: true })
    
    asr.startRecognition((res) => {
      that.setData({ isRecording: false })
      
      if (res.success) {
        if (res.isMock) {
          wx.showToast({ title: '演示模式', icon: 'none' })
        }
        that.setData({ inputText: res.text })
      } else {
        wx.showToast({ title: res.error || '识别失败', icon: 'none' })
      }
    })
  },

  stopVoiceInput() {
    asr.stopRecognition()
    this.setData({ isRecording: false })
  },

  selectScenario(e) {
    const scenario = e.currentTarget.dataset.scenario
    const info = scenarios[scenario]
    
    // 获取用户设置的学习等级
    const settings = wx.getStorageSync('settings') || {}
    const userLevel = settings.level || 'intermediate'
    
    this.setData({
      currentScenario: scenario,
      scenarioInfo: info,
      scenarioMessages: [],
      isLoading: true
    })

    wx.cloud.callFunction({
      name: 'chatWithAI',
      data: {
        action: 'create',
        scenario: scenario,
        userLevel: userLevel
      }
    }).then(res => {
      if (res.result.code === 0) {
        this.setData({
          sessionId: res.result.data.sessionId,
          turnCount: 1
        })
        this.addScenarioMessage('ai', res.result.data.greeting)
      } else {
        wx.showToast({ title: '创建会话失败', icon: 'none' })
      }
      this.setData({ isLoading: false })
    }).catch(err => {
      console.error('创建会话失败:', err)
      wx.showToast({ title: '网络错误', icon: 'none' })
      this.setData({ isLoading: false })
    })
  },

  exitScenario() {
    // 如果对话轮数足够且有评价数据，先保存到历史
    if (this.data.scenarioMessages.length > 2 && this.data.evaluationData) {
      this.saveDialogueToHistory()
    }
    
    if (this.data.sessionId) {
      wx.cloud.callFunction({
        name: 'chatWithAI',
        data: {
          action: 'end',
          sessionId: this.data.sessionId
        }
      }).catch(err => console.error('结束会话失败:', err))
    }
    
    this.setData({
      currentScenario: null,
      scenarioMessages: [],
      scenarioInput: '',
      sessionId: null,
      turnCount: 0,
      showEvaluation: false,
      evaluationData: null
    })
  },

  saveDialogueToHistory() {
    const history = {
      id: Date.now(),
      scenario: this.data.currentScenario,
      scenarioName: this.data.scenarioInfo.name,
      messages: this.data.scenarioMessages,
      turnCount: this.data.turnCount,
      time: new Date().toLocaleString(),
      date: new Date().toDateString()
    }
    
    const dialogueHistory = [history, ...this.data.dialogueHistory]
    this.setData({ dialogueHistory })
    this.saveDialogueHistory()
  },

  onScenarioInput(e) {
    const text = e.detail.value
    this.setData({ 
      scenarioInput: text,
      canSendScenario: text.trim().length > 0
    })
  },

  sendScenarioMessage() {
    const text = this.data.scenarioInput.trim()
    if (!text || !this.data.sessionId) return

    this.addScenarioMessage('user', text)
    this.setData({ scenarioInput: '', isLoading: true })

    wx.cloud.callFunction({
      name: 'chatWithAI',
      data: {
        action: 'chat',
        sessionId: this.data.sessionId,
        userInput: text
      }
    }).then(res => {
      if (res.result.code === 0) {
        this.addScenarioMessage('ai', res.result.data.reply)
        this.setData({ 
          turnCount: res.result.data.turnCount 
        })
      } else {
        wx.showToast({ title: '发送失败', icon: 'none' })
      }
      this.setData({ isLoading: false })
    }).catch(err => {
      console.error('发送消息失败:', err)
      wx.showToast({ title: '网络错误', icon: 'none' })
      this.setData({ isLoading: false })
    })
  },

  startScenarioVoice() {
    const that = this
    this.setData({ isRecording: true })
    
    asr.startRecognition((res) => {
      that.setData({ isRecording: false })
      
      if (res.success) {
        that.setData({ scenarioInput: res.text })
      } else {
        wx.showToast({ title: res.error || '识别失败', icon: 'none' })
      }
    })
  },

  addScenarioMessage(type, content) {
    const newMessage = {
      type,
      content,
      time: new Date().toLocaleTimeString()
    }
    const messages = [...this.data.scenarioMessages, newMessage]
    this.setData({ 
      scenarioMessages: messages,
      scrollTo: 'msg-' + (messages.length - 1)
    })
  },

  showEvaluationModal() {
    // 如果已经有评价数据，直接显示
    if (this.data.evaluationData) {
      this.setData({ showEvaluation: true })
      return
    }
    
    if (!this.data.sessionId) {
      wx.showToast({ title: '暂无报告', icon: 'none' })
      return
    }
    
    // 对话轮数太少时不生成报告
    if (this.data.turnCount < 3) {
      wx.showToast({ title: '对话太少，无法生成报告', icon: 'none' })
      return
    }
    
    this.setData({ isLoading: true })
    
    wx.cloud.callFunction({
      name: 'evaluateDialogue',
      data: {
        sessionId: this.data.sessionId
      }
    }).then(res => {
      if (res.result.code === 0) {
        this.setData({
          evaluationData: res.result.data,
          showEvaluation: true
        })
        this.saveDialogueToHistory()
      } else {
        wx.showToast({ title: '获取报告失败', icon: 'none' })
      }
      this.setData({ isLoading: false })
    }).catch(err => {
      console.error('获取评价失败:', err)
      wx.showToast({ title: '获取报告失败', icon: 'none' })
      this.setData({ isLoading: false })
    })
  },

  hideEvaluationModal() {
    this.setData({ showEvaluation: false })
  },

  onSentenceInput(e) {
    const word = e.detail.value
    this.setData({ 
      sentenceWord: word,
      canGenerate: word.trim().length > 0
    })
  },

  onMeaningInput(e) {
    this.setData({ sentenceMeaning: e.detail.value })
  },

  generateSentence() {
    const word = this.data.sentenceWord.trim()
    const meaning = this.data.sentenceMeaning.trim()
    
    if (!word) {
      wx.showToast({ title: '请输入单词', icon: 'none' })
      return
    }

    this.setData({ isLoading: true })

    // 获取用户设置的学习等级
    const settings = wx.getStorageSync('settings') || {}
    const userLevel = settings.level || 'intermediate'

    wx.cloud.callFunction({
      name: 'generateExamples',
      data: {
        word: word,
        meaning: meaning || word,
        level: userLevel,
        count: 3
      }
    }).then(res => {
      if (res.result.code === 0 && res.result.data.examples) {
        const sentences = res.result.data.examples.map(ex => ({
          en: ex.sentence,
          cn: ex.translation,
          partOfSpeech: ex.partOfSpeech,
          difficulty: ex.difficulty,
          context: ex.context,
          highlight: ex.highlight || word
        }))

        const grammarAnalysis = sentences[0] ? this.analyzeGrammar(sentences[0].en) : []

        this.setData({ 
          generatedSentences: sentences,
          grammarAnalysis,
          isLoading: false
        })
      } else {
        wx.showToast({ title: '生成失败', icon: 'none' })
        this.setData({ isLoading: false })
      }
    }).catch(err => {
      console.error('生成例句失败:', err)
      wx.showToast({ title: '网络错误', icon: 'none' })
      this.setData({ isLoading: false })
    })
  },

  analyzeGrammar(sentence) {
    const analysis = []
    
    grammarRules.forEach(rule => {
      const matches = sentence.match(rule.pattern)
      if (matches && matches.length > 0) {
        analysis.push({
          name: rule.name,
          words: [...new Set(matches)],
          desc: rule.desc
        })
      }
    })
    
    return analysis
  },

  expandContext() {
    const word = this.data.sentenceWord.trim()
    if (!word) return

    this.setData({ isLoading: true, contextExpanded: false })

    wx.cloud.callFunction({
      name: 'generateExamples',
      data: {
        word: word,
        meaning: this.data.sentenceMeaning || word,
        level: 'intermediate',
        count: 1
      }
    }).then(res => {
      if (res.result.code === 0 && res.result.data.examples && res.result.data.examples[0]) {
        const example = res.result.data.examples[0]
        const paragraph = `${example.sentence}\n\n${example.translation}\n\n场景：${example.context || '日常对话'}`
        
        this.setData({ 
          contextParagraph: paragraph,
          contextExpanded: true,
          isLoading: false
        })
      } else {
        this.setData({ isLoading: false })
      }
    }).catch(err => {
      console.error('获取上下文失败:', err)
      this.setData({ isLoading: false })
    })
  },

  speakSentence(e) {
    const text = e.currentTarget.dataset.text
    tts.speak(text, 'en').catch(() => {
      wx.showToast({ title: '朗读失败', icon: 'none' })
    })
  },

  copySentence(e) {
    const text = e.currentTarget.dataset.text
    wx.setClipboardData({
      data: text,
      success: () => {
        wx.showToast({ title: '已复制', icon: 'success' })
      }
    })
  },

  showHistoryModal() {
    this.setData({ showHistory: true })
  },

  hideHistoryModal() {
    this.setData({ showHistory: false })
  },

  viewHistoryDetail(e) {
    const index = e.currentTarget.dataset.index
    const history = this.data.dialogueHistory[index]
    
    this.setData({
      showHistory: false,
      currentScenario: history.scenario,
      scenarioInfo: { name: history.scenarioName },
      scenarioMessages: history.messages,
      turnCount: history.turnCount || 0
    })
  },

  deleteHistory(e) {
    const index = e.currentTarget.dataset.index
    wx.showModal({
      title: '确认删除',
      content: '确定要删除这条对话记录吗？',
      success: (res) => {
        if (res.confirm) {
          const dialogueHistory = this.data.dialogueHistory.filter((_, i) => i !== index)
          this.setData({ dialogueHistory })
          this.saveDialogueHistory()
        }
      }
    })
  },

  clearAllHistory() {
    wx.showModal({
      title: '确认清空',
      content: '确定要清空所有对话记录吗？',
      success: (res) => {
        if (res.confirm) {
          this.setData({ dialogueHistory: [] })
          this.saveDialogueHistory()
          wx.showToast({ title: '已清空', icon: 'success' })
        }
      }
    })
  }
})
