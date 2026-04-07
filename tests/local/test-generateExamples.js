/**
 * generateExamples 云函数本地测试脚本
 */

const mockData = require('./mock-data');

console.log('========================================');
console.log('generateExamples 云函数本地测试');
console.log('========================================\n');

async function testBasicExample() {
  console.log('1. 测试基本例句生成（含释义...');
  console.log('输入参数:', JSON.stringify(mockData.generateExamples.basic, null, 2));
  
  try {
    const cloudFunction = require('../../cloudfunctions/generateExamples/index');
    const result = await cloudFunction.main(mockData.generateExamples.basic, {});
    console.log('测试结果:', JSON.stringify(result, null, 2));
    
    if (result.code === 0) {
      console.log('✅ 基本例句生成测试通过\n');
    } else {
      console.log('❌ 基本例句生成测试失败:', result.message, '\n');
    }
  } catch (error) {
    console.error('❌ 基本例句生成测试异常:', error.message, '\n');
  }
}

async function testWithoutMeaning() {
  console.log('2. 测试无释义例句生成...');
  console.log('输入参数:', JSON.stringify(mockData.generateExamples.withoutMeaning, null, 2));
  
  try {
    const cloudFunction = require('../../cloudfunctions/generateExamples/index');
    const result = await cloudFunction.main(mockData.generateExamples.withoutMeaning, {});
    console.log('测试结果:', JSON.stringify(result, null, 2));
    
    if (result.code === 0) {
      console.log('✅ 无释义例句生成测试通过\n');
    } else {
      console.log('❌ 无释义例句生成测试失败:', result.message, '\n');
    }
  } catch (error) {
    console.error('❌ 无释义例句生成测试异常:', error.message, '\n');
  }
}

async function testAdvancedExample() {
  console.log('3. 测试高级例句生成...');
  console.log('输入参数:', JSON.stringify(mockData.generateExamples.advanced, null, 2));
  
  try {
    const cloudFunction = require('../../cloudfunctions/generateExamples/index');
    const result = await cloudFunction.main(mockData.generateExamples.advanced, {});
    console.log('测试结果:', JSON.stringify(result, null, 2));
    
    if (result.code === 0) {
      console.log('✅ 高级例句生成测试通过\n');
    } else {
      console.log('❌ 高级例句生成测试失败:', result.message, '\n');
    }
  } catch (error) {
    console.error('❌ 高级例句生成测试异常:', error.message, '\n');
  }
}

async function testInvalidParams() {
  console.log('4. 测试无效参数...');
  
  const invalidData = {
    count: 3
  };
  
  console.log('输入参数:', JSON.stringify(invalidData, null, 2));
  
  try {
    const cloudFunction = require('../../cloudfunctions/generateExamples/index');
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
  console.log('开始测试 generateExamples 云函数...\n');
  
  try {
    await testBasicExample();
  } catch (e) {
    console.error('基本例句生成测试异常:', e);
  }
  
  try {
    await testWithoutMeaning();
  } catch (e) {
    console.error('无释义例句生成测试异常:', e);
  }
  
  try {
    await testAdvancedExample();
  } catch (e) {
    console.error('高级例句生成测试异常:', e);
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
