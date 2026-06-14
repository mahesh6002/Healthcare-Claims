import * as React from "react";
import { motion } from "framer-motion";
import { cn } from "../../utils/cn";

export interface ConfidenceBarProps {
  value: number; // 0.0 to 1.0
  showLabel?: boolean;
  size?: "sm" | "md" | "lg";
}

const ConfidenceBar: React.FC<ConfidenceBarProps> = ({
  value,
  showLabel = true,
  size = "md",
}) => {
  // Clamp value between 0 and 1
  const clampedValue = Math.max(0, Math.min(1, value));
  const percentage = clampedValue * 100;

  // Determine colors based on thresholds
  const getColorClasses = (val: number) => {
    if (val >= 0.8) {
      return {
        bar: "bg-success",
        text: "text-success",
        glow: "shadow-[0_0_12px_rgba(52,201,123,0.3)]",
      };
    }
    if (val >= 0.6) {
      return {
        bar: "bg-warning",
        text: "text-warning",
        glow: "shadow-[0_0_12px_rgba(245,166,35,0.3)]",
      };
    }
    return {
      bar: "bg-danger",
      text: "text-danger",
      glow: "shadow-[0_0_12px_rgba(240,82,82,0.3)]",
    };
  };

  const colors = getColorClasses(clampedValue);

  const heightClasses = {
    sm: "h-1.5",
    md: "h-2.5",
    lg: "h-4",
  };

  return (
    <div className="flex items-center gap-3 w-full font-mono">
      <div className="relative w-full bg-bg-tertiary rounded-full overflow-hidden border border-border-subtle">
        <motion.div
          initial={{ width: "0%" }}
          animate={{ width: `${percentage}%` }}
          transition={{
            duration: 0.6,
            ease: [0.34, 1.56, 0.64, 1], // Custom overshoot spring curve
          }}
          className={cn(
            "rounded-full transition-all duration-300",
            heightClasses[size],
            colors.bar,
            colors.glow
          )}
        />
      </div>
      {showLabel && (
        <span
          className={cn(
            "text-xs font-semibold select-none min-w-[32px] text-right",
            colors.text
          )}
        >
          {clampedValue.toFixed(2)}
        </span>
      )}
    </div>
  );
};

export default ConfidenceBar;
