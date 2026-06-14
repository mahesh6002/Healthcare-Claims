import * as React from "react";
import { motion } from "framer-motion";
import { AlertTriangle, ArrowRight } from "lucide-react";
import Button from "../ui/Button";

export interface HumanReviewBannerProps {
  reason?: string;
  onViewReasoning: () => void;
}

export default function HumanReviewBanner({
  reason = "System confidence score is below the 0.80 audit threshold or parsing warnings were detected.",
  onViewReasoning,
}: HumanReviewBannerProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: -15 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -15 }}
      transition={{ duration: 0.35, ease: "easeOut" }}
      className="w-full border border-danger/30 bg-danger-subtle/25 rounded-xl p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-[0_4px_20px_rgba(240,82,82,0.08)] mb-6"
    >
      <div className="flex items-start gap-3">
        <div className="p-2 bg-danger/10 text-danger rounded-lg shrink-0 mt-0.5 sm:mt-0">
          <AlertTriangle className="w-5 h-5 animate-pulse" />
        </div>
        <div className="space-y-0.5">
          <h4 className="text-sm font-sans font-semibold text-text-primary">
            Human Review Required
          </h4>
          <p className="text-xs font-sans text-text-secondary leading-relaxed">
            {reason}
          </p>
        </div>
      </div>

      <Button
        type="button"
        variant="danger"
        onClick={onViewReasoning}
        className="w-full sm:w-auto shrink-0 flex items-center justify-center gap-1.5 py-1.5 px-3.5 text-xs font-sans font-medium"
      >
        <span>View Reasoning</span>
        <ArrowRight className="w-3 h-3" />
      </Button>
    </motion.div>
  );
}
