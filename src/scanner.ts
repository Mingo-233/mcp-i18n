import { readFile } from "fs/promises";
import { join, dirname } from "path";
import { glob } from "glob";
import { existsSync } from "fs";

export interface PageScanResult {
  pagePath: string;
  sourceLocale: string;
  sourceFiles: string[];
  existingLocales: string[];
}

export class I18nScanner {
  /**
   * Scan a specific page's locale directory
   * Structure: {basePath}/{pageName}/{locale}/index.ts
   */
  async scanPage(
    basePath: string,
    pageName: string,
    sourceLocale: string = "en-US"
  ): Promise<PageScanResult> {
    const pagePath = join(basePath, pageName);

    if (!existsSync(pagePath)) {
      throw new Error(`Page locale directory not found: ${pagePath}`);
    }

    const sourceLocalePath = join(pagePath, sourceLocale);
    if (!existsSync(sourceLocalePath)) {
      throw new Error(`Source locale directory not found: ${sourceLocalePath}`);
    }

    const sourceFiles = await glob("**/*.ts", {
      cwd: sourceLocalePath,
      absolute: true,
    });

    if (sourceFiles.length === 0) {
      throw new Error(`No TypeScript files found in ${sourceLocalePath}`);
    }

    const allDirs = await glob("*/", { cwd: pagePath, absolute: false });
    const existingLocales = allDirs.map((d) => d.replace(/\/$/, ""));

    return { pagePath, sourceLocale, sourceFiles, existingLocales };
  }

  /**
   * Load translations from a TypeScript file that exports default object
   */
  async loadTsTranslations(filePath: string): Promise<Record<string, any>> {
    const content = await readFile(filePath, "utf-8");

    const match = content.match(
      /export\s+default\s+(\{[\s\S]*\})\s*(as\s+const)?\s*;?\s*$/
    );

    if (!match) {
      throw new Error(`Could not parse export default from ${filePath}`);
    }

    try {
      const fn = new Function(`return (${match[1]})`);
      return fn();
    } catch (error) {
      throw new Error(`Failed to parse TypeScript object in ${filePath}: ${error}`);
    }
  }
}
