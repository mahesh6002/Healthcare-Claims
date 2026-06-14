import * as React from "react";
import { cn } from "../../utils/cn";

export interface SkeletonProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: "text" | "rectangular" | "circular";
}

const Skeleton: React.FC<SkeletonProps> = ({
  className,
  variant = "rectangular",
  ...props
}) => {
  return (
    <div
      className={cn(
        "relative overflow-hidden bg-bg-tertiary rounded",
        // Shimmer gradient effect using before: pseudo-element
        "before:absolute before:inset-0 before:-translate-x-full before:animate-[shimmer_1.5s_infinite] before:bg-gradient-to-r before:from-transparent before:via-bg-elevated/40 before:to-transparent",
        variant === "text" && "h-4 w-full rounded-sm my-1",
        variant === "circular" && "rounded-full",
        className
      )}
      {...props}
    />
  );
};

export default Skeleton;
