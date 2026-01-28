# MCP i18n 使用指南

## 目录

- [快速开始](#快速开始)
- [配置 Claude Desktop](#配置-claude-desktop)
- [使用示例](#使用示例)
- [Qwen 模型选择](#qwen-模型选择)
- [项目结构要求](#项目结构要求)
- [翻译规则](#翻译规则)
- [增量翻译](#增量翻译)
- [术语表使用](#术语表使用)
- [故障排除](#故障排除)
- [最佳实践](#最佳实践)
- [成本优化](#成本优化)

---

## 快速开始

### 步骤 1: 安装依赖

```bash
cd /path/to/mcp-i18n
npm install
```

### 步骤 2: 获取 API Key

1. 访问 [阿里云百炼控制台](https://bailian.console.aliyun.com/)
2. 开通 DashScope 服务
3. 创建 API Key（格式：`sk-xxxxx`）

### 步骤 3: 配置环境变量

```bash
cp .env.example .env
```

编辑 `.env` 文件：
```env
DASHSCOPE_API_KEY=sk-your-api-key-here
DEFAULT_MODEL=qwen-turbo
```

### 步骤 4: 构建项目

```bash
npm run build
```

---

## 配置 Claude Desktop

### 配置文件位置

- **macOS**: `~/Library/Application Support/Claude/claude_desktop_config.json`
- **Windows**: `%APPDATA%/Claude/claude_desktop_config.json`
- **Linux**: `~/.config/Claude/claude_desktop_config.json`

### 配置步骤

#### 方法 1: 手动配置

1. **打开配置文件**

   macOS:
   ```bash
   open ~/Library/Application\ Support/Claude/claude_desktop_config.json
   ```

   或使用编辑器:
   ```bash
   code ~/Library/Application\ Support/Claude/claude_desktop_config.json
   ```

2. **添加配置内容**

   ```json
   {
     "mcpServers": {
       "i18n-translator": {
         "command": "node",
         "args": ["/path/to/mcp-i18n/dist/index.js"],
         "env": {
           "DASHSCOPE_API_KEY": "sk-your-api-key-here"
         }
       }
     }
   }
   ```

   **注意**: 将 `/path/to/mcp-i18n` 替换为实际的项目路径。

3. **保存并重启 Claude Desktop**

   完全退出 Claude Desktop，然后重新启动。

#### 方法 2: 使用脚本自动配置

运行以下命令自动配置（macOS）:

```bash
./install-mcp.sh
```

### 配置说明

#### 字段解释

- **mcpServers**: MCP 服务器列表
- **i18n-translator**: 服务器名称（可自定义）
- **command**: 执行命令（node）
- **args**: 命令参数（指向编译后的 index.js）
- **env**: 环境变量
  - **DASHSCOPE_API_KEY**: 阿里云百炼 API Key

#### 自定义配置

**修改服务器名称**:

```json
{
  "mcpServers": {
    "my-translator": {
      ...
    }
  }
}
```

**使用不同的模型**:

在环境变量中添加默认模型:

```json
{
  "mcpServers": {
    "i18n-translator": {
      "command": "node",
      "args": ["/path/to/mcp-i18n/dist/index.js"],
      "env": {
        "DASHSCOPE_API_KEY": "your-api-key",
        "DEFAULT_MODEL": "qwen-flash"
      }
    }
  }
}
```

可选模型: `qwen-turbo`, `qwen-plus`, `qwen-max`, `qwen-flash`

**添加多个 MCP 服务**:

```json
{
  "mcpServers": {
    "i18n-translator": {
      "command": "node",
      "args": ["/path/to/mcp-i18n/dist/index.js"],
      "env": {
        "DASHSCOPE_API_KEY": "your-api-key"
      }
    },
    "other-service": {
      "command": "node",
      "args": ["/path/to/other/service.js"]
    }
  }
}
```

### 验证配置

#### 1. 检查配置文件语法

```bash
# macOS
cat ~/Library/Application\ Support/Claude/claude_desktop_config.json | jq .
```

如果没有错误，说明 JSON 格式正确。

#### 2. 重启 Claude Desktop

完全退出 Claude Desktop，然后重新启动。

#### 3. 测试 MCP 服务

在 Claude Desktop 中输入:

```
请扫描项目 /path/to/your/project 的 i18n 文件
```

如果返回 JSON 结果，说明配置成功！

### 安全建议

#### 1. 保护 API Key

不要将包含真实 API Key 的配置文件提交到 Git:

```bash
# 添加到 .gitignore
echo "claude_desktop_config.json" >> .gitignore
```

#### 2. 使用环境变量

可以从系统环境变量读取 API Key:

```json
{
  "mcpServers": {
    "i18n-translator": {
      "command": "node",
      "args": ["/path/to/mcp-i18n/dist/index.js"],
      "env": {
        "DASHSCOPE_API_KEY": "${DASHSCOPE_API_KEY}"
      }
    }
  }
}
```

然后在 shell 配置文件中设置:
```bash
# ~/.zshrc 或 ~/.bashrc
export DASHSCOPE_API_KEY="your-api-key"
```

---

## 使用示例

### 基础翻译

```
请翻译项目 /path/to/your/project，
目标语言：德语、法语、西班牙语、日语、韩语、意大利语、葡萄牙语
```

### 扫描项目

```
请扫描项目 /path/to/your/project 的 i18n 文件
```

### 使用特定模型

```
请使用 qwen-flash 模型翻译项目 /path/to/your/project
```

### 带术语表的翻译

```
请翻译项目 /path/to/your/project，使用以下术语表：
{
  "Dashboard": "仪表板",
  "Settings": "设置",
  "Profile": "个人资料"
}
```

### 指定自定义路径

```
请翻译项目 /path/to/your/project，
i18n 文件夹在 src/assets/locales，
目标语言：简体中文、繁体中文
```

### 支持的语言代码

| 语言 | 代码 | 示例 |
|------|------|------|
| 英语 | `en` | English |
| 德语 | `de` | Deutsch |
| 法语 | `fr` | Français |
| 西班牙语 | `es` | Español |
| 日语 | `ja` | 日本語 |
| 韩语 | `ko` | 한국어 |
| 意大利语 | `it` | Italiano |
| 葡萄牙语 | `pt` | Português |
| 简体中文 | `zh-CN` | 简体中文 |
| 繁体中文 | `zh-TW` | 繁體中文 |
| 俄语 | `ru` | Русский |
| 阿拉伯语 | `ar` | العربية |
| 荷兰语 | `nl` | Nederlands |
| 波兰语 | `pl` | Polski |
| 土耳其语 | `tr` | Türkçe |

---

## Qwen 模型选择

### 模型对比

| 模型 | 速度 | 质量 | 成本 | 推荐场景 |
|------|------|------|------|----------|
| **qwen-flash** | ⚡⚡⚡⚡⚡ | ⭐⭐⭐ | 💰 | 大批量快速翻译 |
| **qwen-turbo** | ⚡⚡⚡⚡ | ⭐⭐⭐⭐ | 💰💰 | 日常翻译（默认） |
| **qwen-plus** | ⚡⚡⚡ | ⭐⭐⭐⭐⭐ | 💰💰💰 | 重要文档 |
| **qwen-max** | ⚡⚡ | ⭐⭐⭐⭐⭐ | 💰💰💰💰 | 专业文档、营销文案 |

### 如何选择模型

1. **日常开发**: 使用 `qwen-turbo`（默认）
   - 性价比最高
   - 质量足够好
   - 速度适中

2. **快速迭代**: 使用 `qwen-flash`
   - 速度最快
   - 成本最低
   - 适合频繁修改的开发阶段

3. **正式发布**: 使用 `qwen-plus` 或 `qwen-max`
   - 翻译质量最高
   - 适合面向用户的正式版本
   - 营销文案、重要文档

---

## 项目结构要求

你的项目应该有类似以下的 i18n 文件结构：

```
your-project/
├── locales/          # 或 i18n/, translations/, lang/ 等
│   ├── en.json       # 英文源文件
│   ├── de.json       # 德语翻译（将自动生成）
│   ├── fr.json       # 法语翻译（将自动生成）
│   └── ...
```

### 支持的目录名称

自动扫描器会查找以下目录：
- `locales/`
- `i18n/`
- `translations/`
- `lang/`
- `languages/`
- `src/locales/`
- `src/i18n/`
- `public/locales/`

### 支持的文件格式

当前版本主要支持 JSON 格式：

```json
{
  "welcome": "Welcome",
  "login": "Login",
  "logout": "Logout",
  "settings": {
    "title": "Settings",
    "profile": "Profile"
  },
  "messages": {
    "success": "Operation completed successfully",
    "error": "An error occurred: {error}"
  }
}
```

---

## 翻译规则

翻译引擎会自动：

1. ✅ **保持 JSON 键名不变**，只翻译值
2. ✅ **保留占位符**
   - `{name}`, `{count}` 等
   - `{{variable}}` 双花括号
   - `%s`, `%d` 等格式化符号
3. ✅ **保留 HTML 标签**
   - `<b>`, `<i>`, `<a>` 等
4. ✅ **保持嵌套结构**
   - 多层级 JSON 对象
5. ✅ **使用术语表**
   - 保持专业术语一致性

---

## 增量翻译

默认开启增量翻译模式，只翻译新增或修改的内容。

### 工作原理

1. 扫描现有翻译文件
2. 对比源文件和目标文件
3. 只翻译缺失的键
4. 保留已有的翻译

### 优点

- 节省 API 调用费用
- 保留人工修正的翻译
- 加快翻译速度

### 完全重新翻译

如果需要完全重新翻译，可以：
1. 删除目标语言文件
2. 或在命令中明确说明"完全重新翻译"

---

## 术语表使用

### 为什么需要术语表

- 保持品牌名称一致
- 统一技术术语翻译
- 避免多义词歧义

### 术语表格式

```json
{
  "Dashboard": "仪表板",
  "Settings": "设置",
  "Profile": "个人资料",
  "MyApp": "我的应用"
}
```

### 使用示例

```
请翻译项目，使用术语表：
{
  "Dashboard": "控制台",
  "Admin": "管理员",
  "User": "用户"
}
```

---

## 故障排除

### 问题：MCP 服务未连接

**检查步骤**：
1. 确认 `npm run build` 成功完成
2. 检查 `dist/index.js` 文件是否存在
3. 确认 Claude Desktop 配置文件路径正确
4. 完全退出并重启 Claude Desktop

### 问题：API Key 错误

**错误信息**: `Invalid API key` 或 `Authentication failed`

**解决方案**:
1. 检查配置文件中的 `DASHSCOPE_API_KEY`
2. 确保 API Key 格式正确（以 `sk-` 开头）
3. 确认 API Key 有效且有足够余额
4. 访问 [阿里云百炼控制台](https://bailian.console.aliyun.com/) 验证

### 问题：找不到 i18n 文件夹

**原因**: 项目使用了非标准的目录名称

**解决方案**: 使用 `i18nPath` 参数指定路径

```
请翻译项目 /path/to/project，
i18n 文件夹在 src/assets/translations
```

### 问题：翻译质量不佳

**可能原因**:
- 使用了速度优先的模型（qwen-flash）
- 源文件英文质量不高
- 缺少上下文或术语表

**解决方案**:
1. 使用更高质量的模型（qwen-plus 或 qwen-max）
2. 提供术语表
3. 改进源文件的英文表达
4. 人工审核和修正关键翻译

### 问题：翻译速度慢

**可能原因**:
- 翻译内容过多
- 使用了高质量但慢速的模型

**解决方案**:
1. 使用 qwen-flash 模型
2. 使用增量翻译模式（默认开启）
3. 分批翻译大型项目

### 问题：占位符被翻译了

**示例**: `{name}` 被翻译成了 `{名称}`

**解决方案**:
- 这是模型错误，重新翻译该文件
- 使用更高质量的模型
- 如果持续出现，请提交 issue

### 问题：某些键没有被翻译

**可能原因**:
- 增量模式下，该键已存在于目标文件
- JSON 结构嵌套过深

**解决方案**:
1. 检查目标文件是否已有该键
2. 删除目标文件重新翻译
3. 或明确要求"完全重新翻译"

### 问题：如何查看 MCP 服务日志

Claude Desktop 的日志位置:
- **macOS**: `~/Library/Logs/Claude/`
- **Windows**: `%APPDATA%/Claude/logs/`

### 问题：如何临时禁用 MCP 服务

方法 1: 注释掉配置
```json
{
  "mcpServers": {
    // "i18n-translator": { ... }
  }
}
```

方法 2: 重命名服务
```json
{
  "mcpServers": {
    "_disabled_i18n-translator": { ... }
  }
}
```

---

## 最佳实践

### 1. 开发阶段

- 使用 `qwen-turbo` 或 `qwen-flash`
- 开启增量翻译
- 频繁更新翻译

### 2. 测试阶段

- 使用 `qwen-plus`
- 提供术语表
- 人工审核关键翻译

### 3. 发布阶段

- 使用 `qwen-max`
- 完整的术语表
- 全面的人工审核

### 4. 维护阶段

- 使用增量翻译
- 保持术语表更新
- 定期审核翻译质量

---

## 成本优化

### 减少 API 调用

1. **使用增量翻译**: 只翻译新增内容
2. **批量翻译**: 一次性翻译多个语言
3. **选择合适模型**: qwen-flash 最便宜

### 估算成本

阿里云百炼按 token 计费：
- 输入 token: 约 ¥0.0008/1K tokens
- 输出 token: 约 ¥0.002/1K tokens

示例：翻译 100 个短句（约 500 tokens）到 7 种语言
- 输入: 500 × 7 = 3500 tokens ≈ ¥0.003
- 输出: 500 × 7 = 3500 tokens ≈ ¥0.007
- 总计: ≈ ¥0.01

（具体价格以阿里云官网为准）

---

## 更新配置

当项目更新后，只需重新构建:

```bash
cd /path/to/mcp-i18n
npm run build
```

然后重启 Claude Desktop 即可，无需修改配置文件。

---

## 相关资源

- [项目 README](./README.md)
- [阿里云百炼控制台](https://bailian.console.aliyun.com/)
- [Qwen 模型文档](https://help.aliyun.com/zh/model-studio/getting-started/models)
- [MCP 协议文档](https://modelcontextprotocol.io/)
- [Claude Desktop 文档](https://claude.ai/desktop)
