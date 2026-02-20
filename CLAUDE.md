# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Build Commands

```bash
npm install        # Install dependencies
npm run build      # Compile TypeScript to dist/
npm run dev        # Watch mode for development
npm start          # Run the MCP server
```

## Architecture

This is an MCP (Model Context Protocol) server for i18n translation using Alibaba Cloud Qwen models.

### Core Modules

- **index.ts** - MCP server entry point, defines tools (`translate_page`, `show_glossary`, `check-i18n`) and handles requests
- **scanner.ts** - Scans page locale directories, parses TypeScript files with `export default {}` format
- **translator.ts** - Calls Qwen API via OpenAI-compatible endpoint for translation
- **generator.ts** - Creates locale directories and TypeScript translation files
- **glossary.ts** - Built-in terminology dictionary per locale (zh-CN, ja-JP, fr-FR, de-DE)

### Translation Flow

```
translate_page(pageName, basePath)
    → Scanner.scanPage() finds {basePath}/{pageName}/en-US/*.ts
    → Scanner.loadTsTranslations() parses export default objects
    → Translator.translate() calls Qwen API with locale-specific glossary
    → Generator.generatePageFile() creates {basePath}/{pageName}/{targetLocale}/*.ts
```

### Directory Structure Convention

Source: `{basePath}/{pageName}/en-US/index.ts`
Output: `{basePath}/{pageName}/{zh-CN|ja-JP|fr-FR|de-DE}/index.ts`

### MCP Tools

- **translate_page** - Core tool: translates a page's locale files with incremental support
- **show_glossary** - Returns the built-in glossary, optionally filtered by locale
- **check-i18n** - Runs `pnpm check` in a given directory to verify translation completeness

### Adding a New Tool

1. Add tool definition in `setupHandlers()` → `ListToolsRequestSchema` handler
2. Add routing in `CallToolRequestSchema` handler
3. Implement `handle*` method on `I18nMCPServer` class
4. Return `{ content: [{ type: "text", text: "..." }] }` format

### API Integration

Uses Alibaba Cloud DashScope with OpenAI-compatible mode:
- Base URL: `https://dashscope.aliyuncs.com/compatible-mode/v1`
- Requires `DASHSCOPE_API_KEY` environment variable
- Models: qwen-turbo (default), qwen-plus, qwen-max, qwen-flash
