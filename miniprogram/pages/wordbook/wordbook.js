// 词卷页面 - 墨言风格
const storage = require('../../utils/storage.js')

Page({
  data: {
    wordbooks: [],
    selectedWordbookId: 'all',
    selectedWordbookName: '全部词卷',
    showWordbookPicker: false,
    isLoading: false,
    importOptions: [],
    expandedWordbookId: null,
    displayWords: [],
    filteredWords: [],
    searchKeyword: '',
    currentPage: 1,
    totalPages: 1,
    masteryLabels: ['未学', '初学', '熟悉', '掌握']
  },

  onLoad() {
    this.loadWordbooks()
    this.loadImportOptions()
  },

  onShow() {
    this.loadWordbooks()
  },

  async loadWordbooks() {
    this.setData({ isLoading: true })
    try {
      const cloudWordbooks = await storage.getCloudWordbooks()
      const wordbooks = cloudWordbooks.map(wb => {
        // 使用符号替代emoji
        let icon = '◈'
        if (wb.name === 'highschool') icon = '◎'
        else if (wb.name === 'cet4') icon = '◉'
        else if (wb.name === 'cet6') icon = '◆'
        
        return {
          id: wb._id,
          name: wb.name === 'highschool' ? '高中英语词汇' : 
                wb.name === 'cet4' ? 'CET4词汇' : 
                wb.name === 'cet6' ? 'CET6词汇' : wb.name,
          type: wb.name,
          totalCount: wb.totalWords || 0,
          icon: icon
        }
      })
      
      wordbooks.unshift({
        id: 'all',
        name: '全部词卷',
        type: 'all',
        totalCount: wordbooks.reduce((sum, wb) => sum + (wb.totalCount || 0), 0),
        icon: '✦'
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

  loadImportOptions() {
    const importOptions = [
      { id: 'highschool', name: '高中英语词汇', desc: '3500词', count: 3500 },
      { id: 'cet4', name: 'CET4词汇', desc: '4500词', count: 4500 },
      { id: 'cet6', name: 'CET6词汇', desc: '5500词', count: 5500 }
    ]
    this.setData({ importOptions })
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
  },

  goToWordbookDetail(e) {
    const { id, name } = e.currentTarget.dataset
    wx.navigateTo({
      url: `/pages/wordbook-detail/wordbook-detail?id=${id}&name=${name}`
    })
  },

  showImportDialog() {
    wx.showModal({
      title: '导入词卷',
      content: '是否从云端导入词卷？',
      success: (res) => {
        if (res.confirm) {
          this.importFromCloud()
        }
      }
    })
  },

  async importFromCloud() {
    wx.showLoading({ title: '导入中...' })
    try {
      await storage.importCloudWordbooks()
      wx.hideLoading()
      wx.showToast({ title: '导入成功' })
      this.loadWordbooks()
    } catch (error) {
      wx.hideLoading()
      wx.showToast({ title: '导入失败', icon: 'none' })
    }
  },

  // 切换词本展开/收起
  toggleWordbook(e) {
    const id = e.currentTarget.dataset.id
    const { expandedWordbookId } = this.data
    
    if (expandedWordbookId === id) {
      // 收起
      this.setData({ expandedWordbookId: null })
    } else {
      // 展开新词本
      this.setData({ 
        expandedWordbookId: id,
        searchKeyword: '',
        currentPage: 1
      })
      this.loadWordbookWords(id)
    }
  },

  // 加载词本单词
  async loadWordbookWords(wordbookId) {
    const wordbook = this.data.wordbooks.find(wb => wb.id === wordbookId)
    if (!wordbook) return
    
    try {
      let words = []
      if (wordbookId === 'all') {
        // 加载所有词本
        const allWordbooks = this.data.wordbooks.filter(wb => wb.id !== 'all')
        for (const wb of allWordbooks) {
          const wbWords = await storage.getCloudWords(wb.type)
          words = words.concat(wbWords)
        }
      } else {
        words = await storage.getCloudWords(wordbook.type)
      }
      
      this.setData({
        filteredWords: words,
        displayWords: words.slice(0, 20),
        totalPages: Math.ceil(words.length / 20) || 1
      })
    } catch (error) {
      console.error('加载单词失败:', error)
      wx.showToast({ title: '加载失败', icon: 'none' })
    }
  },

  // 搜索输入
  onSearchInput(e) {
    const keyword = e.detail.value.toLowerCase()
    const { filteredWords } = this.data
    
    const searched = keyword 
      ? filteredWords.filter(w => 
          w.word.toLowerCase().includes(keyword) || 
          w.meaning.includes(keyword)
        )
      : filteredWords
    
    this.setData({
      searchKeyword: keyword,
      displayWords: searched.slice(0, 20),
      currentPage: 1,
      totalPages: Math.ceil(searched.length / 20) || 1
    })
  },

  // 切换单词详情
  toggleDetail(e) {
    const index = e.currentTarget.dataset.index
    const { displayWords } = this.data
    
    displayWords[index].showDetail = !displayWords[index].showDetail
    this.setData({ displayWords })
  },

  // 朗读单词
  speakWord(e) {
    const word = e.currentTarget.dataset.word
    // 调用TTS
    wx.showToast({ title: '朗读: ' + word, icon: 'none' })
  },

  // 上一页
  prevPage() {
    const { currentPage } = this.data
    if (currentPage > 1) {
      this.setPage(currentPage - 1)
    }
  },

  // 下一页
  nextPage() {
    const { currentPage, totalPages } = this.data
    if (currentPage < totalPages) {
      this.setPage(currentPage + 1)
    }
  },

  // 设置页码
  setPage(page) {
    const { filteredWords } = this.data
    const start = (page - 1) * 20
    const end = start + 20
    
    this.setData({
      currentPage: page,
      displayWords: filteredWords.slice(start, end)
    })
  },

  // 删除词本
  deleteWordbook(e) {
    const id = e.currentTarget.dataset.id
    wx.showModal({
      title: '确认删除',
      content: '确定要删除这个词本吗？',
      success: (res) => {
        if (res.confirm) {
          wx.showToast({ title: '删除功能开发中', icon: 'none' })
        }
      }
    })
  },

  // 隐藏导入弹窗
  hideImportDialog() {
    this.setData({ showImportDialog: false })
  },

  // 阻止冒泡
  stopPropagation() {}
})
