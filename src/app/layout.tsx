import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "个人知识库",
  description: "上传文件，并基于知识库问答或讲解",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN">
      <body>{children}</body>
    </html>
  );
}
