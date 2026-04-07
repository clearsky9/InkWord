/**
 * 语音合成云函数
 * 支持腾讯云TTS和百度TTS
 */

const cloud = require('wx-server-sdk');
const crypto = require('crypto');
const fetch = require('node-fetch');
const { createResponse, validateParams } = require('./common/utils');
const { RESPONSE_CODE } = require('./common/constants');

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

// 腾讯云API配置
const TENCENT_SECRET_ID = process.env.TENCENT_SECRET_ID;
const TENCENT_SECRET_KEY = process.env.TENCENT_SECRET_KEY;
const TENCENT_TTS_URL = 'tts.tencentcloudapi.com';
const TENCENT_SERVICE = 'tts';
const TENCENT_VERSION = '2019-08-23';
const TENCENT_REGION = 'ap-guangzhou';
const TENCENT_ACTION = 'TextToVoice';

/**
 * 主入口函数
 */
exports.main = async (event, context) => {
  const { text, language = 'zh', speed = 0, voiceType = 0, useBaidu = false } = event;
  
  // 参数校验
  const validation = validateParams({ text }, ['text']);
  if (!validation.valid) {
    return createResponse(RESPONSE_CODE.PARAM_ERROR, null, '文本不能为空');
  }
  
  // 限制文本长度
  if (text.length > 500) {
    return createResponse(RESPONSE_CODE.PARAM_ERROR, null, '文本长度不能超过500字符');
  }
  
  try {
    // 如果使用百度TTS或没有配置腾讯云密钥
    if (useBaidu || !TENCENT_SECRET_ID || !TENCENT_SECRET_KEY) {
      console.log('使用百度TTS');
      return await baiduTTS(text, language);
    }
    
    // 调用腾讯云TTS API
    const result = await callTencentTTS(text, language, speed, voiceType);
    return createResponse(RESPONSE_CODE.SUCCESS, result, '合成成功');
    
  } catch (error) {
    console.error('语音合成失败:', error);
    // 降级方案：使用百度TTS
    return await baiduTTS(text, language);
  }
};

/**
 * 使用百度TTS - 下载音频并上传到云存储
 * @param {string} text - 文本
 * @param {string} language - 语言
 */
async function baiduTTS(text, language) {
  try {
    // 构建百度TTS URL
    const lan = language === 'en' ? 'en' : 'zh';
    const encodedText = encodeURIComponent(text);
    const ttsUrl = `https://fanyi.baidu.com/gettts?lan=${lan}&text=${encodedText}&spd=3&source=web`;
    
    console.log('下载百度TTS:', ttsUrl);
    
    // 下载音频文件
    const response = await fetch(ttsUrl);
    if (!response.ok) {
      throw new Error(`下载音频失败: ${response.status}`);
    }
    
    const audioBuffer = await response.buffer();
    
    // 上传到云存储
    const fileName = `tts/${Date.now()}_${Math.random().toString(36).substr(2, 9)}.mp3`;
    const uploadResult = await cloud.uploadFile({
      cloudPath: fileName,
      fileContent: audioBuffer
    });
    
    console.log('上传到云存储:', uploadResult.fileID);
    
    // 获取临时访问链接
    const fileList = await cloud.getTempFileURL({
      fileList: [uploadResult.fileID]
    });
    
    const audioUrl = fileList.fileList[0].tempFileURL;
    
    return createResponse(RESPONSE_CODE.SUCCESS, {
      audioUrl: audioUrl,
      fileID: uploadResult.fileID,
      source: 'baidu',
      text: text,
      language: language
    }, '使用百度TTS');
    
  } catch (error) {
    console.error('百度TTS失败:', error);
    return createResponse(RESPONSE_CODE.SERVER_ERROR, null, '语音合成服务暂不可用');
  }
}

/**
 * 调用腾讯云TTS API
 * @param {string} text - 文本
 * @param {string} language - 语言
 * @param {number} speed - 语速
 * @param {number} voiceType - 音色
 */
async function callTencentTTS(text, language, speed, voiceType) {
  const timestamp = Math.floor(Date.now() / 1000);
  const date = new Date().toISOString().split('T')[0];
  
  // 构建请求参数
  const payload = {
    Text: text,
    SessionId: Date.now().toString(),
    ModelType: 1,
    VoiceType: voiceType,
    Volume: 0,
    Speed: speed,
    Language: language === 'en' ? 'en-US' : 'zh-CN'
  };
  
  const payloadJson = JSON.stringify(payload);
  
  // 构建签名
  const authorization = generateSignature(payloadJson, timestamp, date);
  
  // 发送请求
  const response = await fetch(`https://${TENCENT_TTS_URL}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Host': TENCENT_TTS_URL,
      'X-TC-Action': TENCENT_ACTION,
      'X-TC-Version': TENCENT_VERSION,
      'X-TC-Timestamp': timestamp.toString(),
      'X-TC-Region': TENCENT_REGION,
      'Authorization': authorization
    },
    body: payloadJson
  });
  
  const data = await response.json();
  
  if (data.Response && data.Response.Audio) {
    // 将base64音频上传到云存储
    const audioBuffer = Buffer.from(data.Response.Audio, 'base64');
    const fileName = `tts/${Date.now