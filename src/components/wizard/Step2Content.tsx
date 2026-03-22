"use client";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useSlideStore } from "@/store/useSlideStore";
import { inputModeLabels, toneLabels } from "@/types";

export function Step2Content() {
  const { content, inputMode, purpose, setContent, slideCount, title, tone } = useSlideStore((state) => ({
    inputMode: state.inputMode,
    title: state.title,
    purpose: state.purpose,
    tone: state.tone,
    slideCount: state.slideCount,
    content: state.content,
    setContent: state.setContent,
  }));

  const contentLength = content.trim().length;
  const isAIMode = inputMode === "ai-generate";

  return (
    <div className="grid gap-4 xl:grid-cols-[300px_minmax(0,1fr)]">
      <Card className="border-slate-900 bg-slate-950 text-white xl:sticky xl:top-4 xl:self-start">
        <CardHeader className="pb-4">
          <CardTitle className="text-white">설정 요약</CardTitle>
          <CardDescription className="text-slate-300">
            {isAIMode
              ? "AI가 이 정보를 기준으로 발표 흐름과 핵심 메시지를 스스로 구성합니다."
              : "붙여 넣은 원문을 이 설정 기준에 맞춰 요약하고 재배치합니다."}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4 text-sm">
          <div className="rounded-[22px] border border-white/10 bg-white/5 p-4">
            <p className="text-xs uppercase tracking-[0.22em] text-slate-400">Mode</p>
            <p className="mt-2 text-base font-semibold leading-7">{inputModeLabels[inputMode]}</p>
          </div>
          <div className="rounded-[22px] border border-white/10 bg-white/5 p-4">
            <p className="text-xs uppercase tracking-[0.22em] text-slate-400">Title</p>
            <p className="mt-2 text-base font-semibold leading-7">{title || "아직 주제가 없습니다."}</p>
          </div>
          <div className="rounded-[22px] border border-white/10 bg-white/5 p-4">
            <p className="text-xs uppercase tracking-[0.22em] text-slate-400">Purpose</p>
            <p className="mt-2 max-h-[8rem] overflow-hidden leading-6 text-slate-200">
              {purpose || "추가 목적이나 청중 정보가 없으면 주제 중심으로 일반적인 발표 흐름을 구성합니다."}
            </p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-1">
            <div className="rounded-[22px] border border-white/10 bg-white/5 p-4">
              <p className="text-xs uppercase tracking-[0.22em] text-slate-400">Tone</p>
              <p className="mt-2 font-semibold">{toneLabels[tone]}</p>
            </div>
            <div className="rounded-[22px] border border-white/10 bg-white/5 p-4">
              <p className="text-xs uppercase tracking-[0.22em] text-slate-400">Slides</p>
              <p className="mt-2 font-semibold">정확히 {slideCount}장</p>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card className="border-slate-200/80 bg-white/95">
        <CardHeader className="pb-4">
          <CardTitle>{isAIMode ? "AI 생성 참고사항" : "발표 원문을 붙여 넣어 주세요"}</CardTitle>
          <CardDescription>
            {isAIMode
              ? "비워 두면 주제와 목적만으로 AI가 내용을 스스로 기획합니다. 특정 키워드, 강조 포인트, 제외할 내용이 있으면 선택적으로 적어 주세요."
              : "메모, 약력, 보고서, 회의 초안 텍스트를 그대로 넣으면 AI가 의미 단위로 나눠 슬라이드 흐름으로 재구성합니다."}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="presentation-content">
              {isAIMode ? "추가 가이드 / 키워드 / 반드시 넣을 내용 (선택)" : "발표 원문 / 자료 / 초안"}
            </Label>
            <Textarea
              className="min-h-[360px] text-[15px] leading-7 lg:min-h-[420px]"
              id="presentation-content"
              onChange={(event) => setContent(event.target.value)}
              placeholder={
                isAIMode
                  ? "예: 공공기관 인사담당자 관점, 생성형 AI 도입 배경, 현업 적용 사례, 변화관리 포인트, 결론은 실행 로드맵 중심으로"
                  : "긴 경력 소개, 강의 이력, 연구 실적, 보고서 문안도 그대로 붙여 넣으면 됩니다. [학력], [경력], [연구] 같은 구분이 있으면 더 안정적으로 분리됩니다."
              }
              rows={isAIMode ? 12 : 16}
              value={content}
            />
          </div>

          <div className="grid gap-3 rounded-[22px] border border-slate-200 bg-slate-50/80 p-4 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center">
            <p className="text-sm leading-6 text-slate-500">
              {isAIMode
                ? "장수는 그대로 유지한 채, AI가 발표 흐름과 정보 밀도를 스스로 맞춥니다. 추가 가이드를 많이 넣을수록 원하는 방향으로 더 정교하게 조정됩니다."
                : "입력이 길수록 한 장에 억지로 우겨 넣지 않고, 사용자가 정한 장수 안에서 중요도 중심으로 재배치합니다. 특히 이력서형 텍스트는 대주제별 우선순위를 정해 가독성을 높입니다."}
            </p>
            <span className="self-start rounded-full bg-white px-3 py-1 font-medium text-slate-700 shadow-sm lg:self-auto">
              {isAIMode ? `추가 가이드 ${contentLength.toLocaleString("ko-KR")}자` : `${contentLength.toLocaleString("ko-KR")}자`}
            </span>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
