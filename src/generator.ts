import { writeFile, mkdir } from "fs/promises";
import { join, dirname } from "path";
import { existsSync } from "fs";

export interface GenerateOptions {
  translations: Record<string, any>;
  language: string;
  basePath: string;
  format: "json" | "yaml" | "js" | "ts";
}

export class FileGenerator {
  async generate(options: GenerateOptions): Promise<string> {
    const { translations, language, basePath, format } = options;

    // Ensure directory exists
    if (!existsSync(basePath)) {
      await mkdir(basePath, { recursive: true });
    }

    const filename = `${language}.${format}`;
    const outputPath = join(basePath, filename);

    let content: string;

    switch (format) {
      case "json":
        content = JSON.stringify(translations, null, 2) + "\n";
        break;
      case "yaml":
        throw new Error("YAML format not yet supported");
      case "js":
        content = `export default ${JSON.stringify(translations, null, 2)};\n`;
        break;
      case "ts":
        content = `const translations = ${JSON.stringify(translations, null, 2)};\n\nexport default translations;\n`;
        break;
      default:
        throw new Error(`Unsupported format: ${format}`);
    }

    await writeFile(outputPath, content, "utf-8");
    return outputPath;
  }
}
