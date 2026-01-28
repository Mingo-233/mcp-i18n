import { readFile } from "fs/promises";
import { join, dirname } from "path";
import { glob } from "glob";
import { existsSync } from "fs";

export interface ScanResult {
  i18nPath: string;
  format: "json" | "yaml" | "js" | "ts";
  sourceFile: string | null;
  translationFiles: Array<{
    language: string;
    path: string;
  }>;
}

export class I18nScanner {
  private readonly commonI18nPaths = [
    "locale",
    "i18n",
    "translations",
    "src/locale",
    "src/i18n",
  ];

  async scan(
    projectPath: string,
    customI18nPath?: string
  ): Promise<ScanResult> {
    const i18nPath = customI18nPath
      ? join(projectPath, customI18nPath)
      : await this.findI18nPath(projectPath);

    if (!i18nPath) {
      throw new Error(
        "Could not find i18n folder. Please specify i18nPath manually."
      );
    }

    // Detect file format and find translation files
    const files = await glob("**/*.{json,yaml,yml,js,ts}", {
      cwd: i18nPath,
      absolute: true,
    });

    if (files.length === 0) {
      throw new Error(`No translation files found in ${i18nPath}`);
    }

    // Determine format from first file
    const firstFile = files[0];
    const format = this.detectFormat(firstFile);

    // Parse language codes from filenames
    const translationFiles = files.map((file) => ({
      language: this.extractLanguageCode(file),
      path: file,
    }));

    // Find source file (usually en.json or en-US.json)
    const sourceFile =
      translationFiles.find(
        (f) =>
          f.language === "en" ||
          f.language === "en-US" ||
          f.language === "en_US"
      )?.path || null;

    return {
      i18nPath,
      format,
      sourceFile,
      translationFiles,
    };
  }

  async loadTranslations(filePath: string): Promise<Record<string, any>> {
    const content = await readFile(filePath, "utf-8");
    const format = this.detectFormat(filePath);

    switch (format) {
      case "json":
        return JSON.parse(content);
      case "yaml":
        // For simplicity, we'll focus on JSON. YAML support can be added with js-yaml
        throw new Error("YAML format not yet supported");
      case "js":
      case "ts":
        // For JS/TS modules, we'd need to evaluate or use dynamic import
        throw new Error("JS/TS format not yet supported");
      default:
        throw new Error(`Unsupported format: ${format}`);
    }
  }

  private async findI18nPath(projectPath: string): Promise<string | null> {
    for (const path of this.commonI18nPaths) {
      const fullPath = join(projectPath, path);
      if (existsSync(fullPath)) {
        return fullPath;
      }
    }
    return null;
  }

  private detectFormat(filePath: string): "json" | "yaml" | "js" | "ts" {
    if (filePath.endsWith(".json")) return "json";
    if (filePath.endsWith(".yaml") || filePath.endsWith(".yml")) return "yaml";
    if (filePath.endsWith(".ts")) return "ts";
    if (filePath.endsWith(".js")) return "js";
    return "json";
  }

  private extractLanguageCode(filePath: string): string {
    const filename = filePath.split("/").pop() || "";
    // Extract language code from filename (e.g., en.json -> en, zh-CN.json -> zh-CN)
    return filename.replace(/\.(json|yaml|yml|js|ts)$/, "");
  }
}
