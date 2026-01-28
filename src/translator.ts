import OpenAI from "openai";

export interface TranslateOptions {
  texts: Record<string, string>;
  sourceLang: string;
  targetLang: string;
  apiKey?: string;
  glossary?: Record<string, string>;
  model?: string;
}

export class TranslationEngine {
  async translate(options: TranslateOptions): Promise<Record<string, string>> {
    const { texts, sourceLang, targetLang, apiKey, glossary, model } = options;
    return this.translateWithQwen(
      texts,
      sourceLang,
      targetLang,
      apiKey,
      glossary,
      model
    );
  }

  private async translateWithQwen(
    texts: Record<string, string>,
    sourceLang: string,
    targetLang: string,
    apiKey?: string,
    glossary?: Record<string, string>,
    model?: string
  ): Promise<Record<string, string>> {
    // 阿里云百炼使用 OpenAI 兼容模式
    const client = new OpenAI({
      apiKey: apiKey || process.env.DASHSCOPE_API_KEY,
      baseURL: "https://dashscope.aliyuncs.com/compatible-mode/v1",
    });

    const languageNames: Record<string, string> = {
      en: "English",
      de: "German",
      fr: "French",
      es: "Spanish",
      ja: "Japanese",
      ko: "Korean",
      it: "Italian",
      pt: "Portuguese",
      zh: "Chinese",
      "zh-CN": "Simplified Chinese",
      "zh-TW": "Traditional Chinese",
      ru: "Russian",
      ar: "Arabic",
      nl: "Dutch",
      pl: "Polish",
      tr: "Turkish",
    };

    const sourceLangName = languageNames[sourceLang] || sourceLang;
    const targetLangName = languageNames[targetLang] || targetLang;

    // Build glossary section
    let glossarySection = "";
    if (glossary && Object.keys(glossary).length > 0) {
      glossarySection =
        "\n\n术语表（请使用以下翻译保持一致性）：\n" +
        Object.entries(glossary)
          .map(([key, value]) => `- "${key}" -> "${value}"`)
          .join("\n");
    }

    const prompt = `你是一位专业的翻译专家。请将以下 JSON 对象从 ${sourceLangName} 翻译成 ${targetLangName}。

重要规则：
1. 保持完全相同的 JSON 结构和键名
2. 只翻译值（VALUES），永远不要翻译键（KEYS）
3. 保留所有占位符，如 {variable}、{{variable}}、%s、%d 等
4. 如果存在 HTML 标签，保持不变
5. 保持相同的语气和风格
6. 对于技术术语，使用目标语言中普遍接受的翻译
7. 只返回翻译后的 JSON 对象，不要有任何解释${glossarySection}

输入 JSON：
${JSON.stringify(texts, null, 2)}

翻译后的 JSON：`;

    const completion = await client.chat.completions.create({
      model: model || "qwen-turbo", // 默认使用 qwen-turbo，用户可以指定 qwen-flash
      messages: [
        {
          role: "system",
          content:
            "你是一位专业的翻译专家，擅长准确翻译各种语言的文本，特别是技术文档和应用界面文本。",
        },
        {
          role: "user",
          content: prompt,
        },
      ],
      temperature: 0.3, // 降低温度以获得更一致的翻译
    });
    console.log("m1-", "阿里模型调用");
    const responseText = completion.choices[0]?.message?.content || "";

    // Extract JSON from response (handle markdown code blocks)
    const jsonMatch =
      responseText.match(/```json\n([\s\S]*?)\n```/) ||
      responseText.match(/```\n([\s\S]*?)\n```/);

    const jsonText = jsonMatch ? jsonMatch[1] : responseText;

    try {
      return JSON.parse(jsonText.trim());
    } catch (error) {
      throw new Error(`解析翻译响应失败: ${error}\n响应内容: ${responseText}`);
    }
  }
}
