import type { Metadata } from "next";
import type { ReactNode } from "react";

import "./globals.css";

export const metadata: Metadata = {
  title: "SlideForge — Local AI Deck Studio",
  description:
    "Codex 또는 Claude Code 구독 로그인으로 편집 가능한 프레젠테이션을 만드는 로컬 AI 도구",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: ReactNode;
}>) {
  return (
    <html lang="ko">
      <body>{children}</body>
    </html>
  );
}
