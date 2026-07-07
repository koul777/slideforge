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
        background: `linear-gradient(to right, #F4581C 0%, #FF8A2E ${percentage}%, #ECE9E2 ${percentage}%, #ECE9E2 100%)`,
      }}
      type="range"
      value={value}
    />
  );
}

