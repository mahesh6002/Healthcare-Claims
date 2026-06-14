import * as React from "react";
import { useState } from "react";
import { motion } from "framer-motion";
import { Copy, Check } from "lucide-react";
import { toast } from "react-hot-toast";
import CodeBlock from "../ui/CodeBlock";
import ConfidenceBar from "../ui/ConfidenceBar";
import { cn } from "../../utils/cn";
import type { ICD10Suggestion } from "../../api/types";

export interface ICD10CardProps {
  suggestion: ICD10Suggestion;
  index: number;
  isHighlighted?: boolean;
  confidence?: number; // Optional prop to pass custom confidence
}

function ICD10Card({
  suggestion,
  index,
  isHighlighted = false,
  confidence,
}: ICD10CardProps) {
  const [copied, setCopied] = useState<boolean>(false);

  // Force index 0 to always have highlighted styling
  const shouldHighlight = isHighlighted || index === 0;

  // Fallback to simulated confidence based on index if not provided
  // E.g. top is 0.95, next is 0.88, next is 0.76, etc.
  const displayConfidence = confidence ?? Math.max(0.55, 0.95 - index * 0.08);

  const handleCopyCode = async (e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await navigator.clipboard.writeText(suggestion.code);
      setCopied(true);
      toast.success(`Copied code ${suggestion.code} to clipboard`, {
        id: `copy-${suggestion.code}`,
        style: {
          background: "var(--bg-elevated)",
          color: "var(--text-primary)",
          border: "1px solid var(--border-default)",
        },
      });
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error("Failed to copy code", err);
      toast.error("Failed to copy code to clipboard");
    }
  };

  // Staggered animation variant
  const cardVariants = {
    hidden: { opacity: 0, y: 12 },
    visible: {
      opacity: 1,
      y: 0,
      transition: {
        duration: 0.35,
        ease: "easeOut",
        delay: index * 0.08, // 80ms stagger delay as per PRD Section 8.2
      },
    },
  };

  return (
    <motion.div
      variants={cardVariants}
      initial="hidden"
      animate="visible"
      className={cn(
        "relative border rounded-xl p-5 transition-all duration-300 flex flex-col gap-4",
        shouldHighlight
          ? "border-accent-primary/30 bg-accent-subtle/20 shadow-[0_0_15px_rgba(79,142,247,0.1)]"
          : "border-border-default bg-bg-secondary hover:border-border-strong hover:bg-bg-tertiary"
      )}
    >
      {/* Header: Code + Copy Button */}
      <div className="flex justify-between items-start gap-4">
        <div className="flex items-center gap-3">
          <CodeBlock code={suggestion.code} />
          <span className="text-sm font-sans font-semibold text-text-primary">
            {suggestion.description.split(",")[0] || suggestion.description}
          </span>
        </div>

        <button
          type="button"
          onClick={handleCopyCode}
          className={cn(
            "p-1.5 rounded-md border transition-all flex items-center justify-center shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-primary focus-visible:ring-offset-2 focus-visible:ring-offset-bg-secondary",
            copied
              ? "border-success/30 bg-success/10 text-success"
              : "border-border-subtle bg-bg-primary text-text-secondary hover:text-text-primary hover:border-border-strong"
          )}
          title="Copy code to clipboard"
          aria-label="Copy ICD-10 code"
        >
          {copied ? (
            <Check className="w-3.5 h-3.5 animate-pulse" />
          ) : (
            <Copy className="w-3.5 h-3.5" />
          )}
        </button>
      </div>

      {/* Description */}
      <div className="space-y-1">
        <p className="text-xs font-mono font-medium text-text-secondary uppercase tracking-wider">
          Official Diagnosis
        </p>
        <p className="text-sm font-sans text-text-primary font-light leading-relaxed">
          {suggestion.description}
        </p>
      </div>

      {/* Justification quote */}
      {suggestion.justification && (
        <div className="border-l-2 border-accent-primary/40 pl-3.5 py-1 bg-bg-primary/40 rounded-r-md">
          <p className="text-xs font-mono font-medium text-text-secondary uppercase tracking-wider mb-1">
            Clinical Justification
          </p>
          <blockquote className="text-xs font-sans text-text-secondary italic leading-relaxed">
            "{suggestion.justification}"
          </blockquote>
        </div>
      )}

      {/* Confidence Bar */}
      <div className="pt-2 border-t border-border-subtle/50 space-y-1.5">
        <span className="text-[10px] font-mono font-medium text-text-secondary uppercase tracking-wider">
          Suggestion Confidence
        </span>
        <ConfidenceBar value={displayConfidence} showLabel={true} size="sm" />
      </div>
    </motion.div>
  );
}

export default React.memo(ICD10Card);
