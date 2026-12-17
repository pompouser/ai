export type SourceDoc = {
  id: string;
  filename: string;
  extracted_text: string;
};

export type RetrievedChunk = {
  filename: string;
  text: string;
  score: number;
};

const EXPLAIN_HINTS = ["讲解", "解释", "总结", "概括", "全文", "材料", "知识库", "文件里", "文档"];

function tokens(input: string): string[] {
  const lower = input.toLowerCase();
  const words = lower.match(/[a-z0-9]{2,}/g) ?? [];
  const chars = input.match(/[\u4e00-\u9fff]/g) ?? [];
  const bigrams: string[] = [];
  for (let i = 0; i < chars.length - 1; i += 1) {
    bigrams.push(chars[i] + chars[i + 1]);
  }
  return [...words, ...bigrams];
}

function scoreText(queryTokens: string[], text: string): number {
  if (queryTokens.length === 0) return 0;
  const haystack = text.toLowerCase();
  let hits = 0;
  const seen = new Set<string>();
  for (const token of queryTokens) {
    if (seen.has(token)) continue;
    seen.add(token);
    if (haystack.includes(token.toLowerCase())) hits += token.length >= 2 ? 2 : 1;
  }
  return hits;
}

function splitChunks(text: string): string[] {
  const parts = text
    .split(/\n{2,}/)
    .map((part) => part.trim())
    .filter((part) => part.length > 0);
  if (parts.length > 0) return parts;
  return text.trim() === "" ? [] : [text.trim()];
}

export function wantsOverview(question: string): boolean {
  return EXPLAIN_HINTS.some((hint) => question.includes(hint));
}

export function retrieve(question: string, docs: SourceDoc[], budget: number): RetrievedChunk[] {
  const queryTokens = tokens(question);
  const overview = wantsOverview(question);
  const scored: RetrievedChunk[] = [];

  for (const doc of docs) {
    const chunks = splitChunks(doc.extracted_text);
    for (const chunk of chunks) {
      const score = scoreText(queryTokens, `${doc.filename}\n${chunk}`);
      if (score > 0 || overview) {
        scored.push({ filename: doc.filename, text: chunk, score: score || (overview ? 1 : 0) });
      }
    }
  }

  scored.sort((a, b) => b.score - a.score || b.text.length - a.text.length);
  const best = scored[0]?.score ?? 0;
  const specific = scored.filter((chunk) => chunk.score >= 4);
  const pool = specific.length > 0 ? specific.filter((chunk) => chunk.score >= Math.max(4, best * 0.4)) : overview ? scored : [];

  const picked: RetrievedChunk[] = [];
  const seen = new Set<string>();
  let used = 0;
  for (const chunk of pool) {
    const piece = chunk.text.length > 1800 ? `${chunk.text.slice(0, 1800)}…` : chunk.text;
    const key = `${chunk.filename}\n${piece}`;
    if (seen.has(key)) continue;
    seen.add(key);
    if (used + piece.length > budget && picked.length > 0) continue;
    picked.push({ ...chunk, text: piece });
    used += piece.length;
    if (used >= budget) break;
  }
  return picked;
}

export function formatContext(chunks: RetrievedChunk[]): string {
  return chunks
    .map((chunk, index) => `【资料 ${index + 1}｜文件：${chunk.filename}】\n${chunk.text}`)
    .join("\n\n");
}
