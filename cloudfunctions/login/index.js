/**
 * 用户登录云函数
 * 处理微信登录，获取openid，创建/更新用户信息
 */

const cloud = require('wx-server-sdk')
const crypto = require('crypto')

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()

const RESPONSE_CODE = {
  SUCCESS: 0,
  PARAM_ERROR: 400,
  SERVER_ERROR: 500
}

function createResponse(code, data, message) {
  return { code, data: data || null, message: message || '' }
}

/**
 * 加密敏感信息
 * @param {string} text - 待加密文本
 * @returns {string} 加密后的文本
 */
function encrypt(text) {
  const algorithm = 'aes-256-cbc'
  const key = crypto.scryptSync(process.env.ENCRYPT_KEY || 'default-key-for-miniprogram', 'salt', 32)
  const iv = crypto.randomBytes(16)
  const cipher = crypto.createCipheriv(algorithm, key, iv)
  let encrypted = cipher.update(text, 'utf8', 'hex')
  encrypted += cipher.final('hex')
  return iv.toString('hex') + ':' + encrypted
}

/**
 * 主入口函数
 */
exports.main = async (event, context) => {
  const { action, userInfo } = event
  const wxContext = cloud.getWXContext()
  const openid = wxContext.OPENID
  
  if (!openid) {
    return createResponse(RESPONSE_CODE.PARAM_ERROR, null, '获取用户身份失败')
  }
  
  try {
    switch (action) {
      case 'login':
        return await handleLogin(openid, userInfo)
      case 'getUserInfo':
        return await getUserInfo(openid)
      case 'updateUserInfo':
        return await updateUserInfo(openid, userInfo)
      default:
        return createResponse(RESPONSE_CODE.PARAM_ERROR, null, '未知的action类型')
    }
  } catch (error) {
    console.error('登录处理失败:', error)
    return createResponse(RESPONSE_CODE.SERVER_ERROR, null, error.message)
  }
}

/**
 * 处理用户登录
 * @param {string} openid - 用户openid
 * @param {object} userInfo - 用户信息
 */
async function handleLogin(openid, userInfo) {
  // 查询用户是否已存在
  const userResult = await db.collection('users').where({ openid }).get()
  
  const now = new Date()
  const encryptedOpenid = encrypt(openid)
  
  if (userResult.data.length > 0) {
    // 用户已存在，更新登录时间
    const user = userResult.data[0]
    await db.collection('users').doc(user._id).update({
      data: {
        lastLoginTime: now,
        loginCount: db.command.inc(1),
        updateTime: now
      }
    })
    
    return createResponse(RESPONSE_CODE.SUCCESS, {
      userId: user._id,
      openid: encryptedOpenid,
      nickname: user.nickname,
      avatar: user.avatar,
      level: user.level || 'intermediate',
      dailyGoal: user.dailyGoal || 20,
      isNewUser: false
    }, '登录成功')
  } else {
    // 新用户，创建用户记录
    const newUser = {
      openid: openid,
      openidEncrypted: encryptedOpenid,
      nickname: userInfo?.nickname || '学习者',
      avatar: userInfo?.avatar || '',
      language: 'en',
      level: 'intermediate',
      dailyGoal: 20,
      createTime: now,
      updateTime: now,
      lastLoginTime: now,
      loginCount: 1
    }
    
    const addResult = await db.collection('users').add({ data: newUser })
    
    return createResponse(RESPONSE_CODE.SUCCESS, {
      userId: addResult._id,
      openid: encryptedOpenid,
      nickname: newUser.nickname,
      avatar: newUser.avatar,
      level: newUser.level,
      dailyGoal: newUser.dailyGoal,
      isNewUser: true
    }, '注册成功')
  }
}

/**
 * 获取用户信息
 * @param {string} openid - 用户openid
 */
async function getUserInfo(openid) {
  const userResult = await db.collection('users').where({ openid }).get()
  
  if (userResult.data.length === 0) {
    return createResponse(RESPONSE_CODE.PARAM_ERROR, null, '用户不存在')
  }
  
  const user = userResult.data[0]
  
  return createResponse(RESPONSE_CODE.SUCCESS, {
    userId: user._id,
    nickname: user.nickname,
    avatar: user.avatar,
    language: user.language,
    level: user.level,
    dailyGoal: user.dailyGoal,
    createTime: user.createTime,
    lastLoginTime: user.lastLoginTime
  }, '获取成功')
}

/**
 * 更新用户信息
 * @param {string} openid - 用户openid
 * @param {object} userInfo - 用户信息
 */
async function updateUserInfo(openid, userInfo) {
  if (!userInfo) {
    return createResponse(RESPONSE_CODE.PARAM_ERROR, null, '缺少用户信息')
  }
  
  const userResult = await db.collection('users').where({ openid }).get()
  
  if (userResult.data.length === 0) {
    return createResponse(RESPONSE_CODE.PARAM_ERROR, null, '用户不存在')
  }
  
  const user = userResult.data[0]
  const updateData = {
    updateTime: new Date()
  }
  
  // 只允许更新特定字段
  const allowedFields = ['nickname', 'avatar', 'language', 'level', 'dailyGoal']
  allowedFields.forEach(field => {
    if (userInfo[field] !== undefined) {
      updateData[field] = userInfo[field]
    }
  })
  
  await db.collection('users').doc(user._id).update({ data: updateData })
  
  return createResponse(RESPONSE_CODE.SUCCESS, null, '更新成功')
}
