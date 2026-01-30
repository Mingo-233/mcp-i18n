# MCP i18n 翻译服务 - 技术介绍

## 1. 项目背景与定位

这是一个基于 **MCP (Model Context Protocol)** 的 i18n 翻译服务。MCP 是 Anthropic 推出的开放协议，用于标准化 AI 模型与外部工具的交互方式。选择 MCP 而不是传统的 REST API，是因为它能让 AI Agent 以**声明式**的方式发现和调用工具，实现更自然的人机协作。

## 2. 架构设计

```
┌─────────────────────────────────────────────────────────────┐
│                      MCP Server                              │
│  ┌─────────────────────────────────────────────────────┐    │
│  │              Tool Registry (translate_page)          │    │
│  │  - JSON Schema 定义输入参数                          │    │
│  │  - Zod 运行时类型校验                                │    │
│  └─────────────────────────────────────────────────────┘    │
│                            │                                 │
│                            ▼                                 │
│  ┌─────────────────────────────────────────────────────┐    │
│  │              Pipeline Architecture                   │    │
│  │                                                      │    │
│  │   Scanner ──→ Translator ──→ Generator              │    │
│  │      │            │              │                   │    │
│  │      │            │              └─ 文件生成策略      │    │
│  │      │            └─ LLM API 调用 + 术语表注入       │    │
│  │      └─ AST-like 解析 TypeScript export default     │    │
│  └─────────────────────────────────────────────────────┘    │
│                            │                                 │
│                            ▼                                 │
│  ┌─────────────────────────────────────────────────────┐    │
│  │              Glossary System (术语表)                │    │
│  │  - 按 locale 分区的术语映射                          │    │
│  │  - 编译时打包，避免运行时 I/O                        │    │
│  └─────────────────────────────────────────────────────┘    │
└─────────────────────────────────────────────────────────────┘
```

## 3. 核心技术点

### 3.1 MCP 协议实现

```typescript
// Tool 声明采用 JSON Schema，让 AI Agent 能够"理解"工具能力
{
  name: "translate_page",
  description: "Translate a specific page's locale files...",
  inputSchema: {
    type: "object",
    properties: { ... },
    required: ["pageName", "basePath"]
  }
}
```

MCP 的核心思想是**工具即接口**。AI Agent 通过读取 JSON Schema 来理解工具的输入输出契约，这比传统的 API 文档更加机器可读。

### 3.2 TypeScript 文件解析（无依赖 AST）

```typescript
// 使用正则 + Function 构造器实现轻量级解析
const match = content.match(/export\s+default\s+(\{[\s\S]*\})\s*(as\s+const)?\s*;?\s*$/);
const fn = new Function(`return (${match[1]})`);
return fn();
```

没有引入 Babel 或 TypeScript Compiler API，而是用**正则表达式 + Function 构造器**实现了轻量级的对象字面量解析。这是一个权衡：牺牲了对复杂语法的支持，换取了零依赖和更快的启动速度。

### 3.3 增量翻译算法

```typescript
// 递归比对嵌套对象，只提取新增的 key
private getNewKeys(source: Record<string, any>, existing: Record<string, any>): string[] {
  const checkKeys = (srcObj, existObj, prefix = "") => {
    for (const key in srcObj) {
      if (typeof srcObj[key] === "object") {
        checkKeys(srcObj[key], existObj?.[key] || {}, `${prefix}.${key}`);
      } else if (!existObj || existObj[key] === undefined) {
        newKeys.push(fullKey);
      }
    }
  };
}
```

增量翻译的核心是**深度比对**。实现了一个递归算法来遍历嵌套对象，只提取目标文件中不存在的 key。这避免了重复调用 LLM API，节省成本的同时也保护了已人工校对的翻译。

### 3.4 术语表注入（Prompt Engineering）

```typescript
// 将术语表注入到翻译 prompt 中
let glossarySection = "术语表（请使用以下翻译保持一致性）：\n" +
  Object.entries(glossary).map(([k, v]) => `- "${k}" -> "${v}"`).join("\n");
```

术语表是通过 **Prompt 注入**的方式实现的，而不是后处理替换。这让 LLM 在翻译时就能感知上下文，产生更自然的译文。

## 4. Agent 设计模式

### 4.1 单一职责工具

将服务精简为**单一工具** `translate_page`，而不是提供多个细粒度工具。这是基于 Agent 交互的考虑：AI Agent 更擅长处理**高层意图**（'翻译这个页面'），而不是编排多个低层操作。

### 4.2 声明式参数设计

```typescript
// 参数设计遵循"合理默认 + 可覆盖"原则
sourceLocale: z.string().default("en-US"),
targetLocales: z.array(z.string()).default(["zh-CN", "ja-JP", "fr-FR", "de-DE"]),
incremental: z.boolean().default(true),
```

参数设计采用**渐进式披露**：必填参数只有 `pageName` 和 `basePath`，其他都有合理默认值。这降低了 Agent 的决策负担，同时保留了灵活性。

### 4.3 结构化输出

```json
{
  "success": true,
  "pageName": "mockupA",
  "results": [
    { "file": "index.ts", "targetLocale": "zh-CN", "status": "translated", "translatedKeys": 5 }
  ]
}
```

返回结构化 JSON 而不是自然语言，让 Agent 能够**程序化地理解结果**，便于后续决策（比如判断是否需要重试）。

## 5. 技术选型理由

| 选型 | 理由 |
|------|------|
| **MCP over REST** | 标准化的工具发现机制，AI-native |
| **Qwen over GPT** | 中文翻译质量更好，成本更低 |
| **Zod** | 运行时类型校验 + 自动生成 JSON Schema |
| **无 AST 库** | 启动速度优先，场景受限可接受 |

## 6. 可深入讨论的问题

- "如果让你支持并发翻译多个语言，你会怎么设计？"
- "如何处理 LLM 返回格式不正确的情况？"
- "如果术语表很大，如何优化 prompt 长度？"
- "如何实现翻译结果的版本控制和回滚？"
