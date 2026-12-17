import type { ButtonHTMLAttributes } from "react";
import { cn } from "../../lib/cn";

type Variant = "primary" | "secondary" | "ghost";
type Size = "sm" | "md";

const VARIANTS: Record<Variant, string> = {
  primary: "bg-graphite text-paper hover:bg-graphite-soft",
  secondary: "bg-mist text-graphite hover:bg-hairline",
  ghost: "bg-transparent text-slate hover:bg-mist hover:text-graphite",
};

const SIZES: Record<Size, string> = {
  sm: "h-7.5 gap-1.5 rounded-sm px-2.5 text-xs",
  md: "h-9.5 gap-2.5 rounded-md px-3.5 text-sm",
};

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  size?: Size;
  variant?: Variant;
}

export function Button({
  variant = "secondary",
  size = "md",
  className,
  type = "button",
  ...props
}: ButtonProps) {
  return (
    <button
      className={cn(
        "inline-flex cursor-pointer items-center justify-center font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50",
        VARIANTS[variant],
        SIZES[size],
        className
      )}
      type={type}
      {...props}
    />
  );
}
