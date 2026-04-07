/**
 * evaluateDialogue 云函数本地测试脚本
 */

const mockData = require('./mock-data');

console.log('========================================');
console.log('evaluateDialogue 云函数本地测试');
console.log('========================================\n');

async function testBasicEvaluation() {
  console.log('1. 测试基本对话评价...');
  console.log('输入参数:', JSON.stringify(mockData.evaluateDialogue.basic, null, 2));
  
  try {
    const cloudFunction = require('../../cloudfunctions/evaluateDialogue/index');
    const result = await cloudFunction.main(mockData.evaluateDialogue.basic, {});
    console.log('测试结果:', JSON.stringify(result, null, 2));
    
    if (result.code === 0) {
      console.log('✅ 基本对话评价测试通过\n');
    } else {
      console.log('❌ 基本对话评价测试失败:', result.message, '\n');
    }
  } catch (error) {
    console.error('❌ 基本对话评价测试异常:', error.message, '\n');
  }
}

async function testInvalidParams() {
  console.log('2. 测试无效参数...');
  
  const invalidData = {};
  
  console.log('输入参数:', JSON.stringify(invalidData, null, 2));
  
  try {
    const cloudFunction = require('../../cloudfunctions/evaluateDialogue/index');
    const result = await cloudFunction.main(invalidData, {});
    console.log('测试结果:', JSON.stringify(result, null, 2));
    
    if (result.code === 400) {
      console.log('✅ 无效参数测试通过（正确返回参数错误）\n');
    } else {
      console.log('❌ 无效参数测试失败\n');
    }
  } catch (error) {
    console.error('❌ 无效参数测试异常:', error.message, '\n');
  }
}

async function runAllTests() {
  console.log('开始测试 evaluateDialogue 云函数...\n');
  
  try {
    await testBasicEvaluation();
  } catch (e) {
    console.error('基本对话评价测试异常:', e);
  }
  
  try {
    await testInvalidParams();
  } catch (e) {
    console.error('无效参数测试异常:', e);
  }
  
  console.log('========================================');
  console.log('测试完成');
  console.log('========================================');
}

runAllTests();
