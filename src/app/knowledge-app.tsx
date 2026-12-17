"use client";

import { useEffect, useMemo, useState } from "react";

type DocumentItem = {
  id: string;
  filename: string;
  mime: string;
  byte_size: number;
  created_at: string;
  char_count: number;
};

type AnswerMode = "text" | "markdown" | "pdf";

type AskResult = {
  id: string;
  question: string;
  mode: AnswerMode;
  answer: string;
  covered: boolean;
  modelUsed: boolean;
  sources: string[];
  downloadName: string | null;
};

type HistoryItem = {
  id: string;
  question: string;
  mode: string;
  answer_text: string;
  covered: boolean;
  model_used: boolean;
  download_name: string | null;
  created_at: string;
};

type Status = {
  modelConfigured: boolean;
  modelKeyEnv: string;
};

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function modeLabel(mode: string): string {
  switch (mode) {
    case "text":
      return "页面文字";
    case "markdown":
      return "Markdown 文件";
    case "pdf":
      return "PDF 文件";
    default:
      return mode;
  }
}

export function KnowledgeApp() {
  const [status, setStatus] = useState<Status | null>(null);
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [question, setQuestion] = useState("");
  const [mode, setMode] = useState<AnswerMode>("text");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<AskResult | null>(null);

  const accept = useMemo(() => ".txt,.text,.md,.markdown,.pdf,.docx", []);

  async function refresh() {
    const [statusRes, docsRes, answersRes] = await Promise.all([
      fetch("/api/status"),
      fetch("/api/documents"),
      fetch("/api/answers"),
    ]);
    if (!statusRes.ok || !docsRes.ok || !answersRes.ok) {
      throw new Error("读取知识库失败。");
    }
    setStatus((await statusRes.json()) as Status);
    const docsJson = (await docsRes.json()) as { documents: DocumentItem[] };
    const answersJson = (await answersRes.json()) as { answers: HistoryItem[] };
    setDocuments(docsJson.documents);
    setHistory(answersJson.answers);
  }

  useEffect(() => {
    refresh().catch((err: unknown) => {
      setError(err instanceof Error ? err.message : "读取知识库失败。");
    });
  }, []);

  async function onUpload(fileList: FileList | null) {
    const file = fileList?.[0];
    if (!file) return;
    setBusy(true);
    setError("");
    try {
      const form = new FormData();
      form.set("file", file);
      const response = await fetch("/api/documents", { method: "POST", body: form });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(data.error || "上传失败。");
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "上传失败。");
    } finally {
      setBusy(false);
    }
  }

  async function onRemove(id: string) {
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/documents/${id}`, { method: "DELETE" });
      if (!response.ok) {
        const data = (await response.json()) as { error?: string };
        throw new Error(data.error || "删除失败。");
      }
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "删除失败。");
    } finally {
      setBusy(false);
    }
  }

  async function onAsk() {
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/ask", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ question, mode }),
      });
      const data = (await response.json()) as AskResult & { error?: string };
      if (!response.ok) throw new Error(data.error || "提问失败。");
      setResult(data);
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "提问失败。");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="page">
      <header className="hero">
        <h1>个人知识库</h1>
        <p>把文件放进知识库。提问或要求讲解时，回答只依据这些文件；资料不够时会直接说明没有覆盖。</p>
      </header>

      {status && !status.modelConfigured ? (
        <div className="banner" role="status">
          模型密钥未配置：环境变量 {status.modelKeyEnv} 为空。应用仍可使用，但问答会显示基于原文的摘录，并标明这是演示回答，不会假装已经调用模型。
        </div>
      ) : null}

      <div className="grid">
        <section className="card">
          <h2>文件</h2>
          <p className="hint">支持纯文本（.txt）、Markdown（.md）、PDF（.pdf）和 Word（.docx）。单个文件不超过 8 MB。再次上传同名文件会替换旧文件。扫描版或纯图片 PDF 读不出文字。</p>
          <label className="drop">
            <input
              type="file"
              accept={accept}
              disabled={busy}
              onChange={(event) => {
                void onUpload(event.target.files);
                event.target.value = "";
              }}
            />
            {busy ? "处理中…" : "点击选择文件上传"}
          </label>
          {documents.length === 0 ? (
            <p className="empty">还没有文件。先上传一份资料。</p>
          ) : (
            <ul className="file-list">
              {documents.map((doc) => (
                <li className="file-item" key={doc.id}>
                  <div>
                    <div className="file-name">{doc.filename}</div>
                    <div className="file-meta">
                      {formatSize(doc.byte_size)} · 已提取 {doc.char_count} 字
                    </div>
                  </div>
                  <div className="row-actions">
                    <a className="button secondary" href={`/api/documents/${doc.id}`}>
                      下载
                    </a>
                    <button className="danger" type="button" disabled={busy} onClick={() => void onRemove(doc.id)}>
                      删除
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="card">
          <h2>问答与讲解</h2>
          <label className="field" htmlFor="question">
            你想问什么，或希望讲解哪一部分？
          </label>
          <textarea
            id="question"
            value={question}
            onChange={(event) => setQuestion(event.target.value)}
            placeholder="例如：这份笔记里的光合作用分哪几步？或者：请讲解上传的材料。"
          />
          <div className="modes" role="radiogroup" aria-label="回答方式">
            <label>
              <input type="radio" name="mode" checked={mode === "text"} onChange={() => setMode("text")} />
              页面文字回答
            </label>
            <label>
              <input type="radio" name="mode" checked={mode === "markdown"} onChange={() => setMode("markdown")} />
              生成 Markdown 文件
            </label>
            <label>
              <input type="radio" name="mode" checked={mode === "pdf"} onChange={() => setMode("pdf")} />
              生成 PDF 文件
            </label>
          </div>
          <button type="button" disabled={busy || question.trim() === ""} onClick={() => void onAsk()}>
            {busy ? "正在处理…" : "开始"}
          </button>

          {error ? <p className="error">{error}</p> : null}

          {result ? (
            <div>
              <div className="answer">{result.answer}</div>
              <p className="answer-meta">
                {result.covered ? "回答依据知识库中的文件。" : "知识库文件没有覆盖这个问题。"}
                {result.sources.length > 0 ? ` 引用：${result.sources.join("、")}` : ""}
                {result.modelUsed ? "" : " 本次没有调用模型。"}
              </p>
              {result.downloadName ? (
                <p>
                  <a className="button" href={`/api/answers/${result.id}/file`}>
                    下载 {result.downloadName}
                  </a>
                </p>
              ) : null}
            </div>
          ) : null}

          {history.length > 0 ? (
            <div className="history">
              <h2>最近记录</h2>
              {history.map((item) => (
                <article key={item.id}>
                  <h3>{item.question}</h3>
                  <p className="answer-meta">
                    {modeLabel(item.mode)} · {item.model_used ? "模型回答" : "未调用模型"}
                  </p>
                  <div className="answer">{item.answer_text.length > 280 ? `${item.answer_text.slice(0, 280)}…` : item.answer_text}</div>
                  {item.download_name ? (
                    <p>
                      <a className="button secondary" href={`/api/answers/${item.id}/file`}>
                        下载 {item.download_name}
                      </a>
                    </p>
                  ) : null}
                </article>
              ))}
            </div>
          ) : null}
        </section>
      </div>
    </main>
  );
}
