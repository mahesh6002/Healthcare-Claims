import * as React from "react";
import { cn } from "../../utils/cn";
import Spinner from "./Spinner";

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "ghost" | "danger";
  isLoading?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className,
      variant = "primary",
      isLoading = false,
      disabled,
      leftIcon,
      rightIcon,
      children,
      ...props
    },
    ref
  ) => {
    const baseStyles =
      "inline-flex items-center justify-center font-sans font-medium text-sm rounded-lg transition-all duration-150 outline-none focus-visible:ring-2 focus-visible:ring-accent-primary focus-visible:ring-offset-2 focus-visible:ring-offset-bg-primary disabled:opacity-40 disabled:pointer-events-none transform active:translate-y-0";

    const variants = {
      primary:
        "bg-accent-primary text-bg-primary hover:bg-accent-hover hover:-translate-y-0.5 shadow-[0_0_15px_rgba(79,142,247,0.15)] hover:shadow-[0_0_20px_rgba(79,142,247,0.25)]",
      secondary:
        "bg-transparent border border-border-default text-text-primary hover:border-border-strong hover:bg-bg-tertiary hover:-translate-y-0.5",
      ghost:
        "bg-transparent text-text-secondary hover:text-text-primary hover:bg-bg-tertiary hover:-translate-y-0.5",
      danger:
        "bg-danger-subtle text-danger border border-danger/30 hover:border-danger/60 hover:bg-danger-subtle/80 hover:-translate-y-0.5",
    };

    return (
      <button
        ref={ref}
        disabled={disabled || isLoading}
        className={cn(baseStyles, variants[variant], className)}
        {...props}
      >
        {isLoading ? (
          <span className="flex items-center gap-2">
            <Spinner className="w-4 h-4 text-current" />
            {children}
          </span>
        ) : (
          <span className="flex items-center gap-2 justify-center">
            {leftIcon && <span className="flex">{leftIcon}</span>}
            {children}
            {rightIcon && <span className="flex">{rightIcon}</span>}
          </span>
        )}
      </button>
    );
  }
);

Button.displayName = "Button";

export default Button;
