# 个人知识库

上传文本、Markdown、PDF 或 DOCX，然后基于这些文件提问或讲解。可以选择页面文字回答，或下载生成的 Markdown / PDF。

## 运行

```bash
npm install
npm run dev
```

打开 http://localhost:3000 。

本地没有 `DATABASE_URL` 时，数据保存在 `.pglite/`。发布后由平台提供 Postgres。

## 模型密钥

应用读取 `OPENAI_API_KEY`。可选：`OPENAI_MODEL`（默认 `gpt-4o-mini`）、`OPENAI_BASE_URL`（默认 `https://api.openai.com/v1`）。

未配置密钥时，应用仍可运行，并标明当前是基于原文摘录的演示回答。
