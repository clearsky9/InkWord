/**
 * 云函数本地调试 - 模拟测试数据
 */

module.exports = {
  chatWithAI: {
    create: {
      action: 'create',
      scenario: 'daily'
    },
    chat: {
      action: 'chat',
      sessionId: 'test-session-123',
      userInput: 'Hello, how are you?',
      scenario: 'daily'
    },
    end: {
      action: 'end',
      sessionId: 'test-session-123'
    },
    getHistory: {
      action: 'getHistory',
      sessionId: 'test-session-123'
    }
  },
  
  generateExamples: {
    basic: {
      word: 'hello',
      meaning: '你好',
      level: 'intermediate',
      count: 3
    },
    advanced: {
      word: 'serendipity',
      meaning: '意外发现珍奇事物的本领',
      level: 'advanced',
      count: 5
    },
    withoutMeaning: {
      word: 'world',
      level: 'beginner',
      count: 2
    }
  },
  
  evaluateDialogue: {
    basic: {
      sessionId: 'test-session-123'
    }
  },
  
  speechToText: {
    basic: {
      audioUrl: 'https://example.com/audio.mp3'
    },
    base64: {
      audioBase64: 'data:audio/wav;base64,...'
    }
  },
  
  textToSpeech: {
    basic: {
      text: 'Hello, world!',
      language: 'en'
    },
    chinese: {
      text: '你好，世界！',
      language: 'zh'
    }
  }
};
