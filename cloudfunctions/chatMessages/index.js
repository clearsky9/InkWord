/**
 * 闲谈聊天记录云函数
 * 管理用户的AI助手闲谈聊天记录
 */

const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()

const COLLECTION_NAME = 'chat_messages'

const RESPONSE_CODE = {
  SUCCESS: 0,
  PARAM_ERROR: 400,
  SERVER_ERROR: 500
}

function createResponse(code, data, message) {
  return { code, data: data || null, message: message || '' }
}

/**
 * 确保集合存在
 */
async function ensureCollection() {
  try {
    await db.createCollection(COLLECTION_NAME)
  } catch (err) {
    // 集合已存在
  }
}

/**
 * 主入口函数
 */
exports.main = async (event, context) => {
  const { action, data } = event
  const wxContext = cloud.getWXContext()
  const openid = wxContext.OPENID
  
  if (!openid) {
    return createResponse(RESPONSE_CODE.PARAM_ERROR, null, '用户未登录')
  }
  
  try {
    await ensureCollection()
    
    switch (action) {
      case 'save':
        return await saveChatMessages(openid, data)
      case 'get':
        return await getChatMessages(openid)
      case 'getList':
        return await getChatList(openid, data)
      case 'delete':
        return await deleteChatMessages(openid, data)
      case 'clear':
        return await clearChatMessages(openid)
      default:
        return createResponse(RESPONSE_CODE.PARAM_ERROR, null, '未知的action类型')
    }
  } catch (error) {
    console.error('聊天记录操作失败:', error)
    return createResponse(RESPONSE_CODE.SERVER_ERROR, null, error.message)
  }
}

/**
 * 保存聊天记录
 * @param {string} openid - 用户openid
 * @param {object} data - 聊天记录数据
 */
async function saveChatMessages(openid, data) {
  if (!data || !data.messages || !Array.isArray(data.messages)) {
    return createResponse(RESPONSE_CODE.PARAM_ERROR, null, '缺少消息数据')
  }
  
  const now = new Date()
  
  // 查询是否已有该用户的聊天记录
  const existing = await db.collection(COLLECTION_NAME)
    .where({ userId: openid })
    .get()
  
  if (existing.data.length > 0) {
    // 更新现有记录
    const record = existing.data[0]
    await db.collection(COLLECTION_NAME).doc(record._id).update({
      data: {
        messages: data.messages,
        messageCount: data.messages.length,
        updateTime: now
      }
    })
    
    return createResponse(RESPONSE_CODE.SUCCESS, { id: record._id }, '更新成功')
  } else {
    // 创建新记录
    const result = await db.collection(COLLECTION_NAME).add({
      data: {
        userId: openid,
        messages: data.messages,
        messageCount: data.messages.length,
        createTime: now,
        updateTime: now
      }
    })
    
    return createResponse(RESPONSE_CODE.SUCCESS, { id: result._id }, '保存成功')
  }
}

/**
 * 获取用户聊天记录
 * @param {string} openid - 用户openid
 */
async function getChatMessages(openid) {
  const result = await db.collection(COLLECTION_NAME)
    .where({ userId: openid })
    .get()
  
  if (result.data.length > 0) {
    return createResponse(RESPONSE_CODE.SUCCESS, result.data[0], '获取成功')
  } else {
    return createResponse(RESPONSE_CODE.SUCCESS, { messages: [], messageCount: 0 }, '无记录')
  }
}

/**
 * 获取聊天记录列表（分页）
 * @param {string} openid - 用户openid
 * @param {object} data - 分页参数
 */
async function getChatList(openid, data) {
  const { page = 1, pageSize = 20 } = data || {}
  
  const result = await db.collection(COLLECTION_NAME)
    .where({ userId: openid })
    .skip((page - 1) * pageSize)
    .limit(pageSize)
    .orderBy('updateTime', 'desc')
    .get()
  
  return createResponse(RESPONSE_CODE.SUCCESS, result.data, '获取成功')
}

/**
 * 删除指定聊天记录
 * @param {string} openid - 用户openid
 * @param {object} data - 删除参数
 */
async function deleteChatMessages(openid, data) {
  const { recordId } = data || {}
  
  if (!recordId) {
    return createResponse(RESPONSE_CODE.PARAM_ERROR, null, '缺少记录ID')
  }
  
  // 验证记录属于当前用户
  const record = await db.collection(COLLECTION_NAME).doc(recordId).get()
  
  if (!record.data || record.data.userId !== openid) {
    return createResponse(RESPONSE_CODE.PARAM_ERROR, null, '无权删除此记录')
  }
  
  await db.collection(COLLECTION_NAME).doc(recordId).remove()
  
  return createResponse(RESPONSE_CODE.SUCCESS, null, '删除成功')
}

/**
 * 清空用户所有聊天记录
 * @param {string} openid - 用户openid
 */
async function clearChatMessages(openid) {
  const result = await db.collection(COLLECTION_NAME)
    .where({ userId: openid })
    .get()
  
  const deleteTasks = result.data.map(item => {
    return db.collection(COLLECTION_NAME).doc(item._id).remove()
  })
  
  await Promise.all(deleteTasks)
  
  return createResponse(RESPONSE_CODE.SUCCESS, { deletedCount: result.data.length }, '清空成功')
}
