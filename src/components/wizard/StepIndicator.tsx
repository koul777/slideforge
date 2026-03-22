import { cn } from "@/lib/utils";
import { stepLabels, type SlideStep } from "@/types";

interface StepIndicatorProps {
  currentStep: SlideStep;
}

export function StepIndicator({ currentStep }: StepIndicatorProps) {
  const desktopProgress = ((currentStep - 1) / (stepLabels.length - 1)) * 100;
  const mobileProgress = (currentStep / stepLabels.length) * 100;

  return (
    <div className="w-full">
      <div className="mb-3 flex items-center justify-between text-xs font-medium text-slate-400 sm:hidden">
        <span>{stepLabels[currentStep - 1]?.label}</span>
        <span>
          {currentStep} / {stepLabels.length}
        </span>
      </div>

      <div className="relative hidden sm:block">
        <div className="absolute left-8 right-8 top-5 h-px bg-slate-200" />
        <div
          className="absolute left-8 top-5 h-px bg-slate-950 transition-all duration-300"
          style={{ width: currentStep === 1 ? "0%" : `calc(${desktopProgress}% - 4rem)` }}
        />

        <div className="grid gap-4" style={{ gridTemplateColumns: `repeat(${stepLabels.length}, minmax(0, 1fr))` }}>
          {stepLabels.map((item) => {
            const active = item.step === currentStep;
            const complete = item.step < currentStep;

            return (
              <div key={item.step} className="relative z-10 flex flex-col items-center text-center">
                <div
                  className={cn(
                    "flex h-10 w-10 items-center justify-center rounded-full border text-sm font-semibold transition-all",
                    active || complete
                      ? "border-slate-950 bg-slate-950 text-white"
                      : "border-slate-200 bg-white text-slate-400",
                  )}
                >
                  {item.step}
                </div>
                <p
                  className={cn(
                    "mt-3 text-sm font-semibold",
                    active || complete ? "text-slate-900" : "text-slate-400",
                  )}
                >
                  {item.label}
                </p>
                <p className="mt-1 text-xs text-slate-400">{item.caption}</p>
              </div>
            );
          })}
        </div>
      </div>

      <div className="h-2 overflow-hidden rounded-full bg-slate-200 sm:hidden">
        <div
          className="h-full rounded-full bg-slate-950 transition-all duration-300"
          style={{ width: `${mobileProgress}%` }}
        />
      </div>
    </div>
  );
}
