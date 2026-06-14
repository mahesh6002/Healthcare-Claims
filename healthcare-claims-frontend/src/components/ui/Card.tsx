import * as React from "react";
import { cn } from "../../utils/cn";

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: "base" | "hoverable" | "highlighted";
}

const Card = React.forwardRef<HTMLDivElement, CardProps>(
  ({ className, variant = "base", children, ...props }, ref) => {
    return (
      <div
        ref={ref}
        className={cn(
          "rounded-xl p-6 border transition-all duration-200",
          // Variants
          variant === "base" && "bg-bg-secondary border-border-default",
          variant === "hoverable" &&
            "bg-bg-secondary border-border-default hover:border-border-strong hover:bg-bg-tertiary cursor-pointer",
          variant === "highlighted" &&
            "bg-accent-subtle/20 border-accent-primary/30 shadow-[0_0_15px_rgba(79,142,247,0.1)]",
          className
        )}
        {...props}
      >
        {children}
      </div>
    );
  }
);

Card.displayName = "Card";

export default Card;
