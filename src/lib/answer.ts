import { CONTEXT_CHAR_BUDGET, modelBaseUrl, modelKey, modelName } from "./limits";
import { formatContext, retrieve, type RetrievedChunk, type SourceDoc } from "./retrieve";

export type AnswerMode = "text" | "markdown" | "pdf";

export type GroundedAnswer = {
  text: string;
  covered: boolean;
  modelUsed: boolean;
  sources: string[];
};

const NOT_COVERED =
  "知识库里的文件没有覆盖这个问题。我没有在已上传的资料中找到可以依据的内容，因此不能编造答案。请换一个问题，或先上传相关文件。";

function uniqueSources(chunks: RetrievedChunk[]): string[] {
  return [...new Set(chunks.map((chunk) => chunk.filename))];
}

function extractiveAnswer(question: string, chunks: RetrievedChunk[]): string {
  const sources = uniqueSources(chunks);
  const excerpts = chunks
    .slice(0, 6)
    .map((chunk) => `来自《${chunk.filename}》：\n${chunk.text}`)
    .join("\n\n");
  return [
    "当前未配置模型密钥 OPENAI_API_KEY，下面是根据知识库原文摘录的演示回答，不是模型生成的讲解。",
    `问题：${question}`,
    `依据文件：${sources.join("、")}`,
    "",
    excerpts,
    "",
    "以上内容直接摘自已上传文件。配置密钥后，应用会据此生成更完整的回答或讲解。",
  ].join("\n");
}

async function callModel(question: string, context: string): Promise<string> {
  const key = modelKey();
  const response = await fetch(`${modelBaseUrl().replace(/\/$/, "")}/chat/completions`, {
    method: "POST",
    headers: {
      authorization: `Bearer ${key}`,
      "content-type": "application/json",
    },
    body: JSON.stringify({
      model: modelName(),
      temperature: 0.2,
      messages: [
        {
          role: "system",
          content:
            "你是个人知识库助手。只能根据用户提供的资料回答或讲解。不要使用资料之外的知识来补充事实，不要编造文件内容、数字、人名或结论。如果资料不足以回答，必须明确说“知识库里的文件没有覆盖这个问题”，并指出缺了什么。回答使用中文。可以引用文件名。讲解时按资料原有结构说明，不要添加资料中没有的情节。",
        },
        {
          role: "user",
          content: `问题：\n${question}\n\n知识库资料：\n${context}`,
        },
      ],
    }),
  });
  if (!response.ok) {
    const detail = await response.text();
    throw new Error(`模型调用失败（${response.status}）。${detail.slice(0, 300)}`);
  }
  const data = (await response.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const content = data.choices?.[0]?.message?.content?.trim() ?? "";
  if (content === "") {
    throw new Error("模型没有返回文字。");
  }
  return content;
}

export async function answerQuestion(question: string, docs: SourceDoc[]): Promise<GroundedAnswer> {
  if (docs.length === 0) {
    return {
      text: "知识库还是空的。请先上传文件，再提问或要求讲解。",
      covered: false,
      modelUsed: false,
      sources: [],
    };
  }

  const chunks = retrieve(question, docs, CONTEXT_CHAR_BUDGET);
  if (chunks.length === 0) {
    return { text: NOT_COVERED, covered: false, modelUsed: false, sources: [] };
  }

  const sources = uniqueSources(chunks);
  if (modelKey() === "") {
    return {
      text: extractiveAnswer(question, chunks),
      covered: true,
      modelUsed: false,
      sources,
    };
  }

  const text = await callModel(question, formatContext(chunks));
  const covered = !text.includes("没有覆盖这个问题");
  return { text, covered, modelUsed: true, sources };
}

export function isAnswerMode(value: string): value is AnswerMode {
  return value === "text" || value === "markdown" || value === "pdf";
}
