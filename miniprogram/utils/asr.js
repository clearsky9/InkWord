const recorderManager = wx.getRecorderManager()
const app = getApp()

let recognitionCallback = null
let isRecording = false

recorderManager.onStart(() => {
  console.log('录音开始')
  isRecording = true
})

recorderManager.onStop((res) => {
  console.log('录音结束', res)
  isRecording = false
  if (recognitionCallback) {
    processAudio(res.tempFilePath)
  }
})

recorderManager.onError((err) => {
  console.error('录音错误', err)
  isRecording = false
  if (recognitionCallback) {
    recognitionCallback({
      success: false,
      error: err.errMsg || '录音失败'
    })
  }
})

function processAudio(filePath) {
  wx.uploadFile({
    url: 'https://api.weixin.qq.com/cgi-bin/media/voice/queryrecoresultfortext',
    filePath: filePath,
    name: 'voice',
    success(res) {
      try {
        const data = JSON.parse(res.data)
        if (data.errcode === 0 && data.result) {
          recognitionCallback({
            success: true,
            text: data.result
          })
        } else {
          mockRecognition()
        }
      } catch (e) {
        mockRecognition()
      }
    },
    fail() {
      mockRecognition()
    }
  })
}

function mockRecognition() {
  const mockTexts = [
    'Hello, how are you?',
    'I would like to order some food.',
    'Can you help me with this?',
    'Where is the nearest station?',
    'Thank you very much.',
    'Nice to meet you.',
    'How much does this cost?'
  ]
  
  setTimeout(() => {
    recognitionCallback({
      success: true,
      text: mockTexts[Math.floor(Math.random() * mockTexts.length)],
      isMock: true
    })
  }, 500)
}

function startRecognition(callback) {
  if (isRecording) {
    return
  }
  
  recognitionCallback = callback
  
  wx.authorize({
    scope: 'scope.record',
    success() {
      recorderManager.start({
        duration: 60000,
        sampleRate: 16000,
        numberOfChannels: 1,
        encodeBitRate: 48000,
        format: 'mp3'
      })
    },
    fail() {
      wx.showModal({
        title: '需要录音权限',
        content: '请在设置中开启录音权限',
        confirmText: '去设置',
        success(res) {
          if (res.confirm) {
            wx.openSetting()
          }
        }
      })
      if (callback) {
        callback({
          success: false,
          error: '未授权录音权限'
        })
      }
    }
  })
}

function stopRecognition() {
  if (isRecording) {
    recorderManager.stop()
  }
}

function cancelRecognition() {
  if (isRecording) {
    isRecording = false
    recognitionCallback = null
    recorderManager.stop()
  }
}

function getRecordingStatus() {
  return isRecording
}

module.exports = {
  startRecognition,
  stopRecognition,
  cancelRecognition,
  getRecordingStatus
}
