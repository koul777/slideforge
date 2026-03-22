import { cn } from "@/lib/utils";

export interface RadioGroupOption {
  value: string;
  label: string;
  description?: string;
}

interface RadioGroupProps {
  value: string;
  onValueChange: (value: string) => void;
  options: RadioGroupOption[];
  className?: string;
  name?: string;
}

export function RadioGroup({
  value,
  onValueChange,
  options,
  className,
  name = "radio-group",
}: RadioGroupProps) {
  return (
    <div className={cn("grid gap-3 sm:grid-cols-2", className)} role="radiogroup">
      {options.map((option, index) => {
        const checked = option.value === value;

        return (
          <label
            key={option.value}
            className={cn(
              "group relative cursor-pointer rounded-[24px] border p-4 transition-all",
              checked
                ? "border-slate-950 bg-slate-950 text-white shadow-soft"
                : "border-slate-200 bg-white text-slate-900 hover:-translate-y-0.5 hover:border-slate-300",
            )}
          >
            <input
              checked={checked}
              className="sr-only"
              name={name}
              onChange={() => onValueChange(option.value)}
              type="radio"
              value={option.value}
            />
            <span
              className={cn(
                "inline-flex h-10 w-10 items-center justify-center rounded-2xl text-xs font-semibold",
                checked
                  ? "bg-white/15 text-white"
                  : "bg-slate-100 text-slate-600 group-hover:bg-slate-200",
              )}
            >
              {String(index + 1).padStart(2, "0")}
            </span>
            <p className="mt-4 text-base font-semibold">{option.label}</p>
            {option.description ? (
              <p
                className={cn(
                  "mt-2 text-sm leading-6",
                  checked ? "text-slate-200" : "text-slate-500",
                )}
              >
                {option.description}
              </p>
            ) : null}
          </label>
        );
      })}
    </div>
  );
}

