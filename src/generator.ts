import { writeFile, mkdir } from "fs/promises";
import { join, dirname } from "path";
import { existsSync } from "fs";

export interface GeneratePageOptions {
  translations: Record<string, any>;
  targetLocale: string;
  pagePath: string;
  sourceFilePath: string;
}

export class FileGenerator {
  /**
   * Generate a locale file for a page
   * Creates directory structure: {pagePath}/{targetLocale}/{filename}
   */
  async generatePageFile(options: GeneratePageOptions): Promise<string> {
    const { translations, targetLocale, pagePath, sourceFilePath } = options;

    const sourceLocaleDir = dirname(sourceFilePath);
    const relativeFilePath = sourceFilePath.substring(sourceLocaleDir.length + 1);

    const targetDir = join(pagePath, targetLocale);
    const targetFilePath = join(targetDir, relativeFilePath);
    const targetFileDir = dirname(targetFilePath);

    if (!existsSync(targetFileDir)) {
      await mkdir(targetFileDir, { recursive: true });
    }

    const content = `export default ${JSON.stringify(translations, null, 2)};\n`;
    await writeFile(targetFilePath, content, "utf-8");

    return targetFilePath;
  }
}
