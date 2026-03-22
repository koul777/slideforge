import type { Metadata } from "next";
import type { ReactNode } from "react";

import "./globals.css";

export const metadata: Metadata = {
  title: "HRKIM PPT 생성기",
  description: "텍스트 입력부터 구조화, 디자인 선택, 편집, PPT 다운로드까지 단계별로 진행하는 AI 프레젠테이션 빌더",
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
