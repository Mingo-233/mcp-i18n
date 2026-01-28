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
import { z } from "zod";
import { readFileSync, existsSync } from "fs";
import { resolve } from "path";

const TranslateArgsSchema = z.object({
  projectPath: z.string().describe("Path to the project root directory"),
  sourceLanguage: z
    .string()
    .default("en")
    .describe("Source language code (default: en)"),
  targetLanguages: z
    .array(z.string())
    .describe(
      "Array of target language codes (e.g., ['de', 'fr', 'es', 'ja', 'ko', 'it', 'pt'])"
    ),
  i18nPath: z
    .string()
    .optional()
    .describe(
      "Custom path to i18n folder (optional, will auto-detect if not provided)"
    ),
  model: z
    .string()
    .default("qwen-turbo")
    .describe(
      "Qwen model to use (qwen-turbo, qwen-plus, qwen-max, qwen-flash)"
    ),
  apiKey: z
    .string()
    .optional()
    .describe(
      "DashScope API key (optional, can use env var DASHSCOPE_API_KEY)"
    ),
  glossary: z
    .record(z.string())
    .optional()
    .describe("Custom glossary for consistent terminology (optional, will use config file glossary if not provided)"),
  incremental: z
    .boolean()
    .default(true)
    .describe("Only translate new/modified keys"),
});

// Load MCP configuration
function loadMCPConfig(): { defaultModel?: string; glossary?: Record<string, string> } {
  try {
    const configPath = process.env.MCP_CONFIG_PATH || resolve(process.cwd(), ".mcp.json");
    if (existsSync(configPath)) {
      const configContent = readFileSync(configPath, "utf-8");
      const config = JSON.parse(configContent);
      return config.config || {};
    }
  } catch (error) {
    console.error("Failed to load MCP config:", error);
  }
  return {};
}

class I18nMCPServer {
  private server: Server;
  private scanner: I18nScanner;
  private translator: TranslationEngine;
  private generator: FileGenerator;
  private mcpConfig: { defaultModel?: string; glossary?: Record<string, string> };

  constructor() {
    this.server = new Server(
      {
        name: "mcp-i18n",
        version: "1.0.0",
      },
      {
        capabilities: {
          tools: {},
        },
      }
    );

    this.scanner = new I18nScanner();
    this.translator = new TranslationEngine();
    this.generator = new FileGenerator();
    this.mcpConfig = loadMCPConfig();

    this.setupHandlers();
  }

  private setupHandlers() {
    // List available tools
    this.server.setRequestHandler(ListToolsRequestSchema, async () => ({
      tools: [
        {
          name: "translate_i18n",
          description:
            "Automatically translate i18n files from source language to multiple target languages",
          inputSchema: {
            type: "object",
            properties: {
              projectPath: {
                type: "string",
                description: "Path to the project root directory",
              },
              sourceLanguage: {
                type: "string",
                description: "Source language code (default: en)",
                default: "en",
              },
              targetLanguages: {
                type: "array",
                items: { type: "string" },
                description:
                  "Array of target language codes (e.g., ['de', 'fr', 'es', 'ja', 'ko', 'it', 'pt'])",
              },
              i18nPath: {
                type: "string",
                description:
                  "Custom path to i18n folder (optional, will auto-detect if not provided)",
              },
              model: {
                type: "string",
                description:
                  "Qwen model to use (default: qwen-turbo). Options: qwen-turbo, qwen-plus, qwen-max, qwen-flash",
                default: "qwen-turbo",
              },
              apiKey: {
                type: "string",
                description:
                  "DashScope API key (optional, can use env var DASHSCOPE_API_KEY)",
              },
              glossary: {
                type: "object",
                description:
                  "Custom glossary for consistent terminology (optional, will use config file glossary if not provided)",
              },
              incremental: {
                type: "boolean",
                description: "Only translate new/modified keys (default: true)",
                default: true,
              },
            },
            required: ["projectPath", "targetLanguages"],
          },
        },
        {
          name: "scan_i18n",
          description:
            "Scan project to find i18n files and show current translation status",
          inputSchema: {
            type: "object",
            properties: {
              projectPath: {
                type: "string",
                description: "Path to the project root directory",
              },
            },
            required: ["projectPath"],
          },
        },
      ],
    }));

    // Handle tool calls
    this.server.setRequestHandler(CallToolRequestSchema, async (request) => {
      const { name, arguments: args } = request.params;

      try {
        if (name === "translate_i18n") {
          const validatedArgs = TranslateArgsSchema.parse(args);
          return await this.handleTranslate(validatedArgs);
        } else if (name === "scan_i18n") {
          return await this.handleScan(args as { projectPath: string });
        } else {
          throw new Error(`Unknown tool: ${name}`);
        }
      } catch (error) {
        const errorMessage =
          error instanceof Error ? error.message : String(error);
        return {
          content: [
            {
              type: "text",
              text: `Error: ${errorMessage}`,
            },
          ],
        };
      }
    });
  }

  private async handleScan(args: { projectPath: string }) {
    const result = await this.scanner.scan(args.projectPath);

    return {
      content: [
        {
          type: "text",
          text: JSON.stringify(result, null, 2),
        },
      ],
    };
  }

  private async handleTranslate(args: z.infer<typeof TranslateArgsSchema>) {
    const {
      projectPath,
      sourceLanguage,
      targetLanguages,
      i18nPath,
      model,
      apiKey,
      glossary,
      incremental,
    } = args;

    // Use glossary from args if provided, otherwise use config glossary
    const effectiveGlossary = glossary || this.mcpConfig.glossary;
    const effectiveModel = model || this.mcpConfig.defaultModel || "qwen-turbo";

    // Step 1: Scan for i18n files
    const scanResult = await this.scanner.scan(projectPath, i18nPath);

    if (!scanResult.sourceFile) {
      throw new Error(`Source language file (${sourceLanguage}) not found`);
    }

    // Step 2: Load source translations
    const sourceTranslations = await this.scanner.loadTranslations(
      scanResult.sourceFile
    );

    // Step 3: Translate to each target language
    const results = [];
    for (const targetLang of targetLanguages) {
      const existingFile = scanResult.translationFiles.find(
        (f) => f.language === targetLang
      );
      const existingTranslations = existingFile
        ? await this.scanner.loadTranslations(existingFile.path)
        : {};

      // Determine what needs translation
      const keysToTranslate = incremental
        ? this.getNewKeys(sourceTranslations, existingTranslations)
        : Object.keys(sourceTranslations);

      if (keysToTranslate.length === 0) {
        results.push({
          language: targetLang,
          status: "up-to-date",
          translatedKeys: 0,
        });
        continue;
      }

      // Translate
      const translationsToProcess = keysToTranslate.reduce((acc, key) => {
        acc[key] = sourceTranslations[key];
        return acc;
      }, {} as Record<string, string>);

      const translated = await this.translator.translate({
        texts: translationsToProcess,
        sourceLang: sourceLanguage,
        targetLang,
        apiKey,
        glossary: effectiveGlossary,
        model: effectiveModel,
      });

      // Merge with existing translations
      const finalTranslations = { ...existingTranslations, ...translated };

      // Generate file
      const outputPath = await this.generator.generate({
        translations: finalTranslations,
        language: targetLang,
        basePath: scanResult.i18nPath,
        format: scanResult.format,
      });

      results.push({
        language: targetLang,
        status: "translated",
        translatedKeys: keysToTranslate.length,
        outputPath,
      });
    }

    return {
      content: [
        {
          type: "text",
          text: JSON.stringify(
            {
              success: true,
              sourceLanguage,
              targetLanguages,
              results,
            },
            null,
            2
          ),
        },
      ],
    };
  }

  private getNewKeys(
    source: Record<string, any>,
    existing: Record<string, any>
  ): string[] {
    const newKeys: string[] = [];

    const checkKeys = (srcObj: any, existObj: any, prefix = "") => {
      for (const key in srcObj) {
        const fullKey = prefix ? `${prefix}.${key}` : key;

        if (typeof srcObj[key] === "object" && srcObj[key] !== null) {
          checkKeys(srcObj[key], existObj?.[key] || {}, fullKey);
        } else {
          if (!existObj || existObj[key] === undefined) {
            newKeys.push(fullKey);
          }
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
