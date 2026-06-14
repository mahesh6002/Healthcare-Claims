import * as React from "react";
import { cn } from "../../utils/cn";

export interface SpinnerProps extends React.HTMLAttributes<HTMLSpanElement> {}

const Spinner = React.forwardRef<HTMLSpanElement, SpinnerProps>(
  ({ className, ...props }, ref) => {
    return (
      <span
        ref={ref}
        className={cn(
          "inline-block w-4 h-4 border-2 border-t-transparent border-current rounded-full animate-spin",
          className
        )}
        role="status"
        aria-label="loading"
        {...props}
      />
    );
  }
);

Spinner.displayName = "Spinner";

export default Spinner;
