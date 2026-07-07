import type { Metadata } from "next";
import type { ReactNode } from "react";

import "./globals.css";

export const metadata: Metadata = {
  title: "SlideForge — AI Deck Studio",
  description: "ChatGPT 이미지 기반 AI 프레젠테이션 생성기 — 주제 입력부터 장별 이미지 생성·보내기까지",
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
