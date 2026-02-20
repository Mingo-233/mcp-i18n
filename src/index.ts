#!/usr/bin/env node

import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";
import { I18nScanner } from "./scanner.js";
import { TranslationEngine } from "./translator.js";
import { FileGenerator } from "./generator.js";
import { glossary as defaultGlossary } from "./glossary.js";
import { z } from "zod";
import { existsSync } from "fs";
import { dirname, join } from "path";
import { exec } from "child_process";

const TranslatePageArgsSchema = z.object({
  pageName: z.string().describe("Name of the page to translate (e.g., 'mockupA')"),
  basePath: z.string().describe("Base path to locale directory (e.g., '/packages/web/src/locale')"),
  sourceLocale: z
    .string()
    .default("en-US")
    .describe("Source locale code (default: en-US)"),
  targetLocales: z
    .array(z.string())
    .default(["zh-CN", "ja-JP", "fr-FR", "de-DE"])
    .describe("Target locale codes (default: zh-CN, ja-JP, fr-FR, de-DE)"),
  model: z
    .string()
    .default("qwen-turbo")
    .describe("Qwen model to use (default: qwen-turbo)"),
  apiKey: z
    .string()
    .optional()
    .describe("DashScope API key (optional, can use env var DASHSCOPE_API_KEY)"),
  incremental: z
    .boolean()
    .default(true)
    .describe("Only translate new/modified keys (default: true)"),
});

class I18nMCPServer {
  private server: Server;
  private scanner: I18nScanner;
  private translator: TranslationEngine;
  private generator: FileGenerator;
  private glossary: Record<string, Record<string, string>>;

  constructor() {
    this.server = new Server(
      { name: "mcp-i18n", version: "1.0.0" },
      { capabilities: { tools: {} } }
    );

    this.scanner = new I18nScanner();
    this.translator = new TranslationEngine();
    this.generator = new FileGenerator();
    this.glossary = defaultGlossary;

    this.setupHandlers();
  }

  private setupHandlers() {
    this.server.setRequestHandler(ListToolsRequestSchema, async () => ({
      tools: [
        {
          name: "translate_page",
          description:
            "Translate a specific page's locale files. Use this when user says 'i18n翻译{pageName}页面'. Reads from {basePath}/{pageName}/en-US/ and creates translations in zh-CN, ja-JP, fr-FR, de-DE directories.",
          inputSchema: {
            type: "object",
            properties: {
              pageName: {
                type: "string",
                description: "Name of the page to translate (e.g., 'mockupA')",
              },
              basePath: {
                type: "string",
                description: "Base path to locale directory (e.g., '/packages/web/src/locale')",
              },
              sourceLocale: {
                type: "string",
                description: "Source locale code (default: en-US)",
                default: "en-US",
              },
              targetLocales: {
                type: "array",
                items: { type: "string" },
                description: "Target locale codes (default: zh-CN, ja-JP, fr-FR, de-DE)",
                default: ["zh-CN", "ja-JP", "fr-FR", "de-DE"],
              },
              model: {
                type: "string",
                description: "Qwen model to use (default: qwen-turbo)",
                default: "qwen-turbo",
              },
              apiKey: {
                type: "string",
                description: "DashScope API key (optional, can use env var DASHSCOPE_API_KEY)",
              },
              incremental: {
                type: "boolean",
                description: "Only translate new/modified keys (default: true)",
                default: true,
              },
            },
            required: ["pageName", "basePath"],
          },
        },
        {
          name: "check-i18n",
          description:
            "Run 'pnpm check' in the specified directory to check i18n translation status. Use this when user wants to verify translation completeness.",
          inputSchema: {
            type: "object",
            properties: {
              cwd: {
                type: "string",
                description:
                  "Working directory to run the command in. Defaults to the current working directory.",
              },
            },
          },
        },
        {
          name: "show_glossary",
          description:
            "Export the built-in glossary/terminology dictionary. Use this when user wants to view or check the translation glossary. Optionally filter by locale.",
          inputSchema: {
            type: "object",
            properties: {
              locale: {
                type: "string",
                description:
                  "Optional locale code to filter (e.g., 'zh-CN'). If omitted, returns all locales.",
              },
            },
          },
        },
      ],
    }));

    this.server.setRequestHandler(CallToolRequestSchema, async (request) => {
      const { name, arguments: args } = request.params;

      try {
        if (name === "translate_page") {
          const validatedArgs = TranslatePageArgsSchema.parse(args);
          return await this.handleTranslatePage(validatedArgs);
        }
        if (name === "check-i18n") {
          return await this.handleCheckI18n(args as { cwd?: string });
        }
        if (name === "show_glossary") {
          return this.handleExportGlossary(args as { locale?: string });
        }
        throw new Error(`Unknown tool: ${name}`);
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : String(error);
        return {
          content: [{ type: "text", text: `Error: ${errorMessage}` }],
        };
      }
    });
  }

  private async handleTranslatePage(args: z.infer<typeof TranslatePageArgsSchema>) {
    const { pageName, basePath, sourceLocale, targetLocales, model, apiKey, incremental } = args;

    const scanResult = await this.scanner.scanPage(basePath, pageName, sourceLocale);
    const results = [];

    for (const sourceFile of scanResult.sourceFiles) {
      const sourceTranslations = await this.scanner.loadTsTranslations(sourceFile);

      for (const targetLocale of targetLocales) {
        const localeGlossary = this.glossary[targetLocale] || {};
        const sourceLocaleDir = dirname(sourceFile);
        const relativeFilePath = sourceFile.substring(sourceLocaleDir.length + 1);
        const targetFilePath = join(scanResult.pagePath, targetLocale, relativeFilePath);

        let existingTranslations: Record<string, any> = {};
        if (existsSync(targetFilePath)) {
          try {
            existingTranslations = await this.scanner.loadTsTranslations(targetFilePath);
          } catch {
            existingTranslations = {};
          }
        }

        const keysToTranslate = incremental
          ? this.getNewKeys(sourceTranslations, existingTranslations)
          : Object.keys(sourceTranslations);

        if (keysToTranslate.length === 0) {
          results.push({ file: relativeFilePath, targetLocale, status: "up-to-date", translatedKeys: 0 });
          continue;
        }

        const translationsToProcess = keysToTranslate.reduce((acc, key) => {
          acc[key] = sourceTranslations[key];
          return acc;
        }, {} as Record<string, string>);

        const translated = await this.translator.translate({
          texts: translationsToProcess,
          sourceLang: sourceLocale,
          targetLang: targetLocale,
          apiKey,
          glossary: localeGlossary,
          model,
        });

        const finalTranslations = { ...existingTranslations, ...translated };

        const outputPath = await this.generator.generatePageFile({
          translations: finalTranslations,
          targetLocale,
          pagePath: scanResult.pagePath,
          sourceFilePath: sourceFile,
        });

        results.push({ file: relativeFilePath, targetLocale, status: "translated", translatedKeys: keysToTranslate.length, outputPath });
      }
    }

    return {
      content: [{
        type: "text",
        text: JSON.stringify({ success: true, pageName, sourceLocale, targetLocales, results }, null, 2),
      }],
    };
  }

  private handleCheckI18n(args: { cwd?: string }): Promise<{ content: { type: "text"; text: string }[] }> {
    const cwd = args.cwd || process.cwd();

    return new Promise((resolve) => {
      exec("pnpm check", { cwd, timeout: 60000 }, (error, stdout, stderr) => {
        const output = [stdout, stderr].filter(Boolean).join("\n");
        resolve({
          content: [{
            type: "text" as const,
            text: error
              ? `Command failed (exit code ${error.code}):\n${output}`
              : `Command succeeded:\n${output}`,
          }],
        });
      });
    });
  }

  private handleExportGlossary(args: { locale?: string }) {
    const { locale } = args;

    if (locale) {
      const localeGlossary = this.glossary[locale];
      if (!localeGlossary) {
        const availableLocales = Object.keys(this.glossary).join(", ");
        return {
          content: [{
            type: "text" as const,
            text: `Locale "${locale}" not found in glossary. Available locales: ${availableLocales}`,
          }],
        };
      }
      return {
        content: [{
          type: "text" as const,
          text: JSON.stringify({ locale, terms: localeGlossary, count: Object.keys(localeGlossary).length }, null, 2),
        }],
      };
    }

    const summary = Object.entries(this.glossary).map(([loc, terms]) => ({
      locale: loc,
      count: Object.keys(terms).length,
      terms,
    }));

    return {
      content: [{
        type: "text" as const,
        text: JSON.stringify({ locales: summary, totalLocales: summary.length }, null, 2),
      }],
    };
  }

  private getNewKeys(source: Record<string, any>, existing: Record<string, any>): string[] {
    const newKeys: string[] = [];
    const checkKeys = (srcObj: any, existObj: any, prefix = "") => {
      for (const key in srcObj) {
        const fullKey = prefix ? `${prefix}.${key}` : key;
        if (typeof srcObj[key] === "object" && srcObj[key] !== null) {
          checkKeys(srcObj[key], existObj?.[key] || {}, fullKey);
        } else if (!existObj || existObj[key] === undefined) {
          newKeys.push(fullKey);
        }
      }
    };
    checkKeys(source, existing);
    return newKeys;
  }

  async run() {
    const transport = new StdioServerTransport();
    await this.server.connect(transport);
    console.error("MCP i18n Translation Server running on stdio");
  }
}

const server = new I18nMCPServer();
server.run().catch(console.error);
