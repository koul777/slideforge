import { cn } from "@/lib/utils";

interface SliderProps {
  value: number;
  onValueChange: (value: number) => void;
  min: number;
  max: number;
  step?: number;
  className?: string;
}

export function Slider({
  value,
  onValueChange,
  min,
  max,
  step = 1,
  className,
}: SliderProps) {
  const percentage = ((value - min) / (max - min)) * 100;

  return (
    <input
      className={cn(
        "slider h-2 w-full cursor-pointer rounded-full bg-slate-200",
        className,
      )}
      max={max}
      min={min}
      onChange={(event) => onValueChange(Number(event.target.value))}
      step={step}
      style={{
        background: `linear-gradient(to right, rgb(15 23 42) 0%, rgb(15 23 42) ${percentage}%, rgb(226 232 240) ${percentage}%, rgb(226 232 240) 100%)`,
      }}
      type="range"
      value={value}
    />
  );
}

