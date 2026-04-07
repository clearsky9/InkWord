/**
 * chatWithAI 云函数本地测试脚本
 */

const mockData = require('./mock-data');

console.log('========================================');
console.log('chatWithAI 云函数本地测试');
console.log('========================================\n');

async function testCreateSession() {
  console.log('1. 测试创建会话...');
  console.log('输入参数:', JSON.stringify(mockData.chatWithAI.create, null, 2));
  
  try {
    const cloudFunction = require('../../cloudfunctions/chatWithAI/index');
    const result = await cloudFunction.main(mockData.chatWithAI.create, {});
    console.log('测试结果:', JSON.stringify(result, null, 2));
    
    if (result.code === 0) {
      console.log('✅ 创建会话测试通过\n');
      return result.data.sessionId;
    } else {
      console.log('❌ 创建会话测试失败:', result.message, '\n');
      return null;
    }
  } catch (error) {
    console.error('❌ 创建会话测试异常:', error.message, '\n');
    return null;
  }
}

async function testChat(sessionId) {
  console.log('2. 测试发送消息...');
  
  const chatData = {
    ...mockData.chatWithAI.chat,
    sessionId: sessionId || mockData.chatWithAI.chat.sessionId
  };
  
  console.log('输入参数:', JSON.stringify(chatData, null, 2));
  
  try {
    const cloudFunction = require('../../cloudfunctions/chatWithAI/index');
    const result = await cloudFunction.main(chatData, {});
    console.log('测试结果:', JSON.stringify(result, null, 2));
    
    if (result.code === 0) {
      console.log('✅ 发送消息测试通过\n');
    } else {
      console.log('❌ 发送消息测试失败:', result.message, '\n');
    }
  } catch (error) {
    console.error('❌ 发送消息测试异常:', error.message, '\n');
  }
}

async function testEndSession(sessionId) {
  console.log('3. 测试结束会话...');
  
  const endData = {
    ...mockData.chatWithAI.end,
    sessionId: sessionId || mockData.chatWithAI.end.sessionId
  };
  
  console.log('输入参数:', JSON.stringify(endData, null, 2));
  
  try {
    const cloudFunction = require('../../cloudfunctions/chatWithAI/index');
    const result = await cloudFunction.main(endData, {});
    console.log('测试结果:', JSON.stringify(result, null, 2));
    
    if (result.code === 0) {
      console.log('✅ 结束会话测试通过\n');
    } else {
      console.log('❌ 结束会话测试失败:', result.message, '\n');
    }
  } catch (error) {
    console.error('❌ 结束会话测试异常:', error.message, '\n');
  }
}

async function runAllTests() {
  console.log('开始测试 chatWithAI 云函数...\n');
  
  let sessionId = null;
  
  try {
    sessionId = await testCreateSession();
  } catch (e) {
    console.error('创建会话测试异常:', e);
  }
  
  try {
    await testChat(sessionId);
  } catch (e) {
    console.error('发送消息测试异常:', e);
  }
  
  try {
    await testEndSession(sessionId);
  } catch (e) {
    console.error('结束会话测试异常:', e);
  }
  
  console.log('========================================');
  console.log('测试完成');
  console.log('========================================');
}

runAllTests();
