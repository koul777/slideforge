import { cn } from "@/lib/utils";
import type { SlideStep } from "@/types";

interface WizardStepLabel {
  step: SlideStep;
  label: string;
  caption: string;
}

interface StepRailProps {
  currentStep: SlideStep;
  onStepSelect?: (step: SlideStep) => void;
  stepLabels: WizardStepLabel[];
}

/** 다크 사이드레일용 세로 스텝 타임라인 */
export function StepRail({ currentStep, onStepSelect, stepLabels }: StepRailProps) {
  return (
    <ol className="relative">
      {stepLabels.map((item, index) => {
        const active = item.step === currentStep;
        const complete = item.step < currentStep;
        const clickable = complete && onStepSelect;
        const isLast = index === stepLabels.length - 1;

        return (
          <li key={item.step} className="relative">
            {!isLast ? (
              <span
                aria-hidden
                className={cn(
                  "absolute left-[15px] top-9 h-[calc(100%-20px)] w-px",
                  complete ? "bg-ember/70" : "bg-white/10",
                )}
              />
            ) : null}
            <button
              className={cn(
                "group relative flex w-full items-start gap-3.5 rounded-xl px-2 py-2.5 text-left transition",
                clickable ? "cursor-pointer hover:bg-white/5" : "cursor-default",
              )}
              disabled={!clickable}
              onClick={() => clickable && onStepSelect(item.step)}
              type="button"
            >
              <span
                className={cn(
                  "relative z-10 flex h-8 w-8 flex-none items-center justify-center rounded-full border text-xs font-semibold transition",
                  active
                    ? "border-ember bg-ember text-white shadow-[0_0_18px_rgba(244,88,28,0.5)]"
                    : complete
                      ? "border-ember/60 bg-ink-800 text-ember"
                      : "border-white/15 bg-transparent text-white/35",
                )}
              >
                {complete ? (
                  <svg fill="none" height="13" viewBox="0 0 24 24" width="13">
                    <path
                      d="M5 12.5 10 17.5 19 7"
                      stroke="currentColor"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth="2.6"
                    />
                  </svg>
                ) : (
                  item.step
                )}
              </span>
              <span className="min-w-0 pt-0.5">
                <span
                  className={cn(
                    "block text-sm font-semibold leading-5",
                    active ? "text-white" : complete ? "text-white/75" : "text-white/35",
                  )}
                >
                  {item.label}
                </span>
                <span
                  className={cn(
                    "mt-0.5 block text-xs leading-4",
                    active ? "text-white/55" : "text-white/25",
                  )}
                >
                  {item.caption}
                </span>
              </span>
            </button>
          </li>
        );
      })}
    </ol>
  );
}

/** 모바일 상단바용 가로 진행 표시 */
export function StepProgress({
  currentStep,
  stepLabels,
}: {
  currentStep: SlideStep;
  stepLabels: WizardStepLabel[];
}) {
  return (
    <div className="flex items-center gap-2">
      {stepLabels.map((item) => {
        const active = item.step === currentStep;
        const complete = item.step < currentStep;

        return (
          <span
            key={item.step}
            className={cn(
              "h-1.5 flex-1 rounded-full transition-all",
              active ? "bg-ember" : complete ? "bg-ember/50" : "bg-white/12",
            )}
          />
        );
      })}
    </div>
  );
}
