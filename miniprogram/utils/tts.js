/**
 * 语音合成工具 - 使用有道语音API
 */

// 获取全局音频上下文
let audioContext = null

/**
 * 初始化音频上下文
 */
function getAudioContext() {
  if (!audioContext) {
    audioContext = wx.createInnerAudioContext()
  }
  return audioContext
}

/**
 * 使用有道语音API进行语音合成
 * @param {string} word - 要朗读的单词
 * @param {string} lang - 语言 ('en' 或 'zh')
 * @param {number} type - 0=美式发音, 1=英式发音
 * @returns {Promise}
 */
function speak(word, lang = 'en', type = 0) {
  return new Promise((resolve, reject) => {
    if (!word) {
      reject(new Error('单词不能为空'))
      return
    }

    console.log('使用有道语音API:', word)

    // 有道语音API
    // type=0: 美式发音
    // type=1: 英式发音
    const url = `https://dict.youdao.com/dictvoice?type=${type}&audio=${encodeURIComponent(word)}`

    const audioCtx = getAudioContext()
    audioCtx.src = url
    
    audioCtx.onPlay(() => {
      console.log('开始播放')
    })
    
    audioCtx.onEnded(() => {
      console.log('播放结束')
      resolve()
    })
    
    audioCtx.onError((err) => {
      console.error('播放失败', err)
      wx.showToast({
        title: '语音播放失败',
        icon: 'none',
        duration: 2000
      })
      reject(err)
    })
    
    audioCtx.play()
  })
}

/**
 * 停止播放
 */
function stop() {
  const ctx = getAudioContext()
  if (ctx) {
    ctx.stop()
  }
}

module.exports = {
  speak,
  stop
}
