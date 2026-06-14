import * as React from "react";
import { cn } from "../../utils/cn";

export interface CodeBlockProps extends React.HTMLAttributes<HTMLElement> {
  code: string;
}

const CodeBlock = React.forwardRef<HTMLElement, CodeBlockProps>(
  ({ className, code, ...props }, ref) => {
    return (
      <code
        ref={ref}
        className={cn(
          "font-mono bg-bg-primary text-accent-primary px-2 py-1 rounded border border-border-subtle tracking-wider select-all",
          className
        )}
        style={{ letterSpacing: "0.08em" }}
        {...props}
      >
        {code}
      </code>
    );
  }
);

CodeBlock.displayName = "CodeBlock";

export default CodeBlock;
