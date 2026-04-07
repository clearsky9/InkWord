/**
 * 语音识别云函数
 * 调用腾讯云ASR API将语音转换为文本
 */

const cloud = require('wx-server-sdk');
const crypto = require('crypto');
const { createResponse, validateParams } = require('./common/utils');
const { RESPONSE_CODE } = require('./common/constants');

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

// 腾讯云API配置
const TENCENT_SECRET_ID = process.env.TENCENT_SECRET_ID;
const TENCENT_SECRET_KEY = process.env.TENCENT_SECRET_KEY;
const TENCENT_ASR_URL = 'asr.tencentcloudapi.com';
const TENCENT_SERVICE = 'asr';
const TENCENT_VERSION = '2019-06-14';
const TENCENT_REGION = 'ap-guangzhou';
const TENCENT_ACTION = 'SentenceRecognition';

/**
 * 主入口函数
 */
exports.main = async (event, context) => {
  const { audioUrl, audioBase64, language = 'zh' } = event;
  
  // 参数校验
  if (!audioUrl && !audioBase64) {
    return createResponse(RESPONSE_CODE.PARAM_ERROR, null, '请提供音频URL或Base64编码');
  }
  
  try {
    // 如果没有配置腾讯云密钥，使用模拟识别
    if (!TENCENT_SECRET_ID || !TENCENT_SECRET_KEY) {
      console.log('腾讯云密钥未配置，使用模拟识别');
      return mockRecognition(language);
    }
    
    // 调用腾讯云ASR API
    const result = await callTencentASR(audioUrl, audioBase64, language);
    return createResponse(RESPONSE_CODE.SUCCESS, result, '识别成功');
    
  } catch (error) {
    console.error('语音识别失败:', error);
    // 降级方案：返回模拟识别结果
    return mockRecognition(language);
  }
};

/**
 * 调用腾讯云ASR API
 * @param {string} audioUrl - 音频URL
 * @param {string} audioBase64 - Base64编码的音频
 * @param {string} language - 语言
 */
async function callTencentASR(audioUrl, audioBase64, language) {
  const timestamp = Math.floor(Date.now() / 1000);
  const date = new Date().toISOString().split('T')[0];
  
  // 构建请求参数
  const payload = {
    ProjectId: 0,
    SubServiceType: 2,
    EngSerViceType: language === 'en' ? '16k_en' : '16k_zh',
    SourceType: audioUrl ? 0 : 1,
    VoiceFormat: 'mp3',
    UsrAudioKey: Date.now().toString()
  };
  
  if (audioUrl) {
    payload.Url = audioUrl;
  } else {
    payload.Data = audioBase64;
  }
  
  const payloadJson = JSON.stringify(payload);
  
  // 构建签名
  const authorization = generateSignature(payloadJson, timestamp, date);
  
  // 发送请求
  const response = await fetch(`https://${TENCENT_ASR_URL}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Host': TENCENT_ASR_URL,
      'X-TC-Action': TENCENT_ACTION,
      'X-TC-Version': TENCENT_VERSION,
      'X-TC-Timestamp': timestamp.toString(),
      'X-TC-Region': TENCENT_REGION,
      'Authorization': authorization
    },
    body: payloadJson
  });
  
  const data = await response.json();
  
  if (data.Response && data.Response.Result) {
    return {
      text: data.Response.Result,
      confidence: data.Response.Confidence || 0.9
    };
  }
  
  throw new Error(data.Response?.Error?.Message || '识别失败');
}

/**
 * 生成腾讯云API签名
 * @param {string} payload - 请求体
 * @param {number} timestamp - 时间戳
 * @param {string} date - 日期
 */
function generateSignature(payload, timestamp, date) {
  // 1. 构建规范请求
  const httpRequestMethod = 'POST';
  const canonicalUri = '/';
  const canonicalQueryString = '';
  const canonicalHeaders = `content-type:application/json\nhost:${TENCENT_ASR_URL}\n`;
  const signedHeaders = 'content-type;host';
  const hashedRequestPayload = crypto.createHash('sha256').update(payload).digest('hex');
  const canonicalRequest = `${httpRequestMethod}\n${canonicalUri}\n${canonicalQueryString}\n${canonicalHeaders}\n${signedHeaders}\n${hashedRequestPayload}`;
  
  // 2. 构建待签名字符串
  const algorithm = 'TC3-HMAC-SHA256';
  const credentialScope = `${date}/${TENCENT_SERVICE}/tc3_request`;
  const hashedCanonicalRequest = crypto.createHash('sha256').update(canonicalRequest).digest('hex');
  const stringToSign = `${algorithm}\n${timestamp}\n${credentialScope}\n${hashedCanonicalRequest}`;
  
  // 3. 计算签名
  const secretDate = crypto.createHmac('sha256', `TC3${TENCENT_SECRET_KEY}`).update(date).digest();
  const secretService = crypto.createHmac('sha256', secretDate).update(TENCENT_SERVICE).digest();
  const secretSigning = crypto.createHmac('sha256', secretService).update('tc3_request').digest();
  const signature = crypto.createHmac('sha256', secretSigning).update(stringToSign).digest('hex');
  
  // 4. 构建Authorization
  return `${algorithm} Credential=${TENCENT_SECRET_ID}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;
}

/**
 * 模拟语音识别（降级方案）
 * @param {string} language - 语言
 */
function mockRecognition(language) {
  const mockTexts = {
    zh: [
      '你好，请问有什么可以帮助您的？',
      '我想预约一个明天的会议。',
      '今天的天气真不错。',
      '请帮我查一下这个单词的意思。',
      '谢谢你的帮助。'
    ],
    en: [
      'Hello, how are you today?',
      'I would like to order some food.',
      'Can you help me find this address?',
      'The weather is really nice today.',
      'Thank you very much for your help.',
      'Could you please repeat that?',
      'I am learning English.',
      'What time is it now?'
    ]
  };
  
  const texts = mockTexts[language] || mockTexts.en;
  const randomText = texts[Math.floor(Math.random() * texts.length)];
  
  return createResponse(RESPONSE_CODE.SUCCESS, {
    text: randomText,
    confidence: 0.85,
    isMock: true
  }, '模拟识别结果');
}
