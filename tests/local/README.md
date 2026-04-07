# 云函数本地测试文件说明

## 目录

1. [文件列表](#文件列表)
2. [快速开始](#快速开始)
3. [使用说明](#使用说明)

---

## 文件列表

| 文件名 | 说明 |
|---------|------|
| `mock-data.js` | 模拟测试数据 |
| `test-chatWithAI.js` | chatWithAI 云函数测试 |
| `test-generateExamples.js` | generateExamples 云函数测试 |
| `test-evaluateDialogue.js` | evaluateDialogue 云函数测试 |

---

## 快速开始

### 前置要求

- Node.js 14.0 或更高版本

### 安装依赖

在项目根目录执行：

```bash
npm install
```

---

## 使用说明

### 1. 测试单个云函数

```bash
# 测试 chatWithAI
node tests/local/test-chatWithAI.js

# 测试 generateExamples
node tests/local/test-generateExamples.js

# 测试 evaluateDialogue
node tests/local/test-evaluateDialogue.js
```

### 2. 使用微信开发者工具本地调试

1. 打开微信开发者工具
2. 右键点击云函数文件夹
3. 选择「本地调试」
4. 在调试面板输入测试数据（参考 `mock-data.js` 中的数据）

### 3. 修改测试数据

编辑 `mock-data.js` 中的数据来测试不同场景：

```javascript
// 修改 mock-data.js
module.exports = {
  chatWithAI: {
    chat: {
      action: 'chat',
      userInput: '你好，我是测试消息',
      // ...
    }
  }
};
```

---

## 测试内容说明

### chatWithAI 测试

- ✅ 创建会话
- ✅ 发送消息
- ✅ 结束会话
- ✅ 获取历史记录

### generateExamples 测试

- ✅ 基本例句生成（含释义）
- ✅ 无释义例句生成
- ✅ 高级例句生成
- ✅ 无效参数测试

### evaluateDialogue 测试

- ✅ 基本对话评价
- ✅ 无效参数测试

---

## 注意事项

1. **本地测试需要云开发环境** - 本地测试需要正确配置云开发环境
2. **API Key** - 确保通义千问 API Key 需要配置
3. **数据库权限** - 确保有数据库读写权限
4. **网络连接** - 确保能访问通义千问 API

---

## 更多帮助

详见根目录的 `云函数本地调试指南.md` 文档
