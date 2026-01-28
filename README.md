# MCP i18n Translation Service

一个基于 Model Context Protocol (MCP) 的自动化多语言翻译服务，使用阿里云百炼 Qwen 大模型进行高质量翻译。

## 功能特性

- 🤖 **智能翻译**: 使用阿里云百炼 Qwen 系列模型进行上下文感知的翻译
- 🔍 **自动发现**: 自动扫描项目中的 i18n 文件夹和翻译文件
- 📦 **批量处理**: 一次性翻译多个目标语言
- 🔄 **增量更新**: 只翻译新增或修改的内容，避免重复翻译
- 📚 **术语表支持**: 保持专业术语翻译的一致性
- 🎯 **多格式支持**: 支持 JSON、YAML、JS/TS 等格式（当前版本主要支持 JSON）
- ⚡ **多模型选择**: 支持 qwen-turbo、qwen-plus、qwen-max、qwen-flash

## 安装

```bash
npm install
npm run build
```

## 配置

### 1. 获取阿里云百炼 API Key

1. 访问 [阿里云百炼控制台](https://bailian.console.aliyun.com/)
2. 开通 DashScope 服务
3. 创建 API Key

### 2. 配置环境变量

```bash
cp .env.example .env
```

编辑 `.env` 文件：

```env
DASHSCOPE_API_KEY=sk-your-dashscope-api-key-here
DEFAULT_MODEL=qwen-turbo
```

## 在 Claude Desktop 中使用

在 Claude Desktop 的配置文件中添加此 MCP 服务：

**macOS**: `~/Library/Application Support/Claude/claude_desktop_config.json`
**Windows**: `%APPDATA%/Claude/claude_desktop_config.json`

```json
{
  "mcpServers": {
    "i18n-translator": {
      "command": "node",
      "args": ["/Users/mingo/Documents/github/mcp-i18n/dist/index.js"],
      "env": {
        "DASHSCOPE_API_KEY": "sk-your-dashscope-api-key-here"
      }
    }
  }
}
```

重启 Claude Desktop 后，你就可以在对话中使用翻译功能了。

## 使用示例

### 1. 扫描项目中的 i18n 文件

```
请扫描 /path/to/my/project 的 i18n 文件
```

Claude 会调用 `scan_i18n` 工具，返回：
- i18n 文件夹位置
- 文件格式
- 已有的语言文件列表

### 2. 翻译到多个语言

```
请将 /path/to/my/project 的英文翻译成德语、法语、西班牙语、日语、韩语、意大利语和葡萄牙语
```

Claude 会调用 `translate_i18n` 工具，自动：
1. 读取英文源文件
2. 使用 Qwen 模型翻译到各目标语言
3. 创建或更新对应的语言文件

### 3. 使用特定模型

```
请使用 qwen-flash 模型翻译项目
```

### 4. 使用自定义术语表

```
请翻译项目，使用以下术语表：
- "Dashboard" 翻译为 "控制面板"
- "Settings" 翻译为 "设置"
```

## 支持的 Qwen 模型

| 模型 | 特点 | 适用场景 |
|------|------|----------|
| **qwen-turbo** | 平衡性能和成本 | 日常翻译任务（默认） |
| **qwen-plus** | 更高质量 | 重要文档翻译 |
| **qwen-max** | 最高质量 | 专业文档、营销文案 |
| **qwen-flash** | 极速响应 | 大批量快速翻译 |

## 项目结构

```
mcp-i18n/
├── src/
│   ├── index.ts          # MCP 服务器主入口
│   ├── scanner.ts        # i18n 文件扫描器
│   ├── translator.ts     # Qwen 翻译引擎
│   └── generator.ts      # 翻译文件生成器
├── example/
│   └── locales/
│       └── en.json       # 示例英文翻译文件
├── package.json
├── tsconfig.json
└── README.md
```

## 架构设计

### 核心模块

1. **Scanner (扫描器)**
   - 自动发现项目中的 i18n 文件夹
   - 支持常见的目录结构（locales, i18n, translations 等）
   - 解析文件格式和语言代码

2. **Translator (翻译引擎)**
   - 调用阿里云百炼 Qwen API 进行翻译
   - 支持批量翻译减少 API 调用
   - 保持占位符和 HTML 标签不变
   - 支持自定义术语表

3. **Generator (文件生成器)**
   - 创建或更新翻译文件
   - 保持文件格式一致
   - 支持增量更新

### 翻译流程

```
用户输入命令
    ↓
MCP Server 接收请求
    ↓
Scanner 扫描 i18n 文件
    ↓
Translator 调用 Qwen API 翻译
    ↓
Generator 生成/更新文件
    ↓
返回翻译结果
```

## 技术实现

### 阿里云百炼 API 集成

本项目使用阿里云百炼的 OpenAI 兼容模式，通过 `openai` SDK 调用：

```typescript
const client = new OpenAI({
  apiKey: process.env.DASHSCOPE_API_KEY,
  baseURL: "https://dashscope.aliyuncs.com/compatible-mode/v1",
});
```

### 翻译提示词优化

针对 Qwen 模型优化的中文提示词，确保：
- 准确理解翻译要求
- 保持 JSON 结构完整
- 保留占位符和特殊标记
- 使用术语表保持一致性

## 支持的语言

- 🇬🇧 English (en)
- 🇩🇪 German (de)
- 🇫🇷 French (fr)
- 🇪🇸 Spanish (es)
- 🇯🇵 Japanese (ja)
- 🇰🇷 Korean (ko)
- 🇮🇹 Italian (it)
- 🇵🇹 Portuguese (pt)
- 🇨🇳 Simplified Chinese (zh-CN)
- 🇹🇼 Traditional Chinese (zh-TW)
- 🇷🇺 Russian (ru)
- 🇸🇦 Arabic (ar)
- 🇳🇱 Dutch (nl)
- 🇵🇱 Polish (pl)
- 🇹🇷 Turkish (tr)

## 常见问题

### Q: 如何获取 DashScope API Key？

访问 [阿里云百炼控制台](https://bailian.console.aliyun.com/)，开通服务后在 API-KEY 管理页面创建。

### Q: 哪个模型最适合我？

- **日常使用**: qwen-turbo（默认，性价比高）
- **快速翻译**: qwen-flash（速度最快）
- **高质量**: qwen-plus 或 qwen-max

### Q: 如何自定义 i18n 文件夹路径？

使用 `i18nPath` 参数：

```
请翻译项目，i18n 文件夹在 src/assets/locales
```

### Q: 翻译质量如何保证？

1. 使用高质量的 Qwen 模型
2. 提供清晰的翻译指令和上下文
3. 使用术语表保持一致性
4. 建议人工审核关键翻译

### Q: API 调用费用如何？

阿里云百炼按 token 计费，具体价格请参考 [官方定价](https://help.aliyun.com/zh/model-studio/getting-started/models)。建议：
- 使用增量翻译模式减少重复翻译
- 选择合适的模型（qwen-flash 最便宜）

## 性能优化建议

1. **使用增量翻译**: 默认开启，只翻译新增内容
2. **选择合适模型**: qwen-flash 适合大批量翻译
3. **批量处理**: 一次性翻译多个语言
4. **术语表**: 减少翻译不一致导致的返工

## 开发计划

- ✅ 支持阿里云百炼 Qwen 模型
- ✅ 增量翻译
- ✅ 术语表支持
- ⏳ 并发翻译多个语言
- ⏳ 翻译缓存机制
- ⏳ 支持 YAML 和 JS/TS 格式
- ⏳ 翻译进度实时反馈
- ⏳ 翻译质量评分

## 许可证

MIT

## 相关链接

- [阿里云百炼官网](https://bailian.console.aliyun.com/)
- [Qwen 模型文档](https://help.aliyun.com/zh/model-studio/getting-started/models)
- [MCP 协议文档](https://modelcontextprotocol.io/)
