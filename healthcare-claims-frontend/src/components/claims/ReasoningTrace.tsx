import * as React from "react";
import { useState, useRef, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ChevronDown, BrainCircuit, Activity, Database } from "lucide-react";
import { cn } from "../../utils/cn";
import Badge from "../ui/Badge";

export interface ReasoningTraceProps {
  rationale: string;
  iterationCount: number;
  retrievedDocsCount: number;
  // Allows parent to control expanded state (e.g. when clicking the banner link)
  forceOpen?: boolean;
}

export default function ReasoningTrace({
  rationale,
  iterationCount = 1,
  retrievedDocsCount = 3,
  forceOpen = false,
}: ReasoningTraceProps) {
  const [isOpen, setIsOpen] = useState<boolean>(false);
  const contentRef = useRef<HTMLDivElement>(null);

  // Sync forceOpen prop
  useEffect(() => {
    if (forceOpen) {
      setIsOpen(true);
      // Smooth scroll to reasoning trace if forced open
      setTimeout(() => {
        contentRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
      }, 100);
    }
  }, [forceOpen]);

  // Parse markdown-like bullets or numbers into step items for step-by-step styling
  const formatRationaleSteps = (text: string) => {
    if (!text) return [];
    
    // Split by common step delimiters (e.g., "Step 1:", "\n-", or numbered lines)
    const lines = text.split(/\n+/).map(line => line.trim()).filter(line => line.length > 0);
    
    // If it's already a plain block, split it by sentences if it's too long
    if (lines.length <= 1 && text.includes(".")) {
      return text.split(/(?<=[.!?])\s+/).map((sentence, i) => ({
        id: i,
        title: `Observation ${i + 1}`,
        content: sentence,
      }));
    }

    return lines.map((line, index) => {
      // Try to extract step prefix
      const stepMatch = line.match(/^(?:Step\s*\d+|[*-]|\d+\.)\s*(.*)/i);
      const content = stepMatch ? stepMatch[1] : line;
      let title = `Analysis Phase ${index + 1}`;
      
      if (line.toLowerCase().startsWith("step")) {
        const titleMatch = line.match(/^(Step\s*\d+[^:]*):/i);
        title = titleMatch ? titleMatch[1] : `Step ${index + 1}`;
      } else if (line.toLowerCase().startsWith("retrieved")) {
        title = "Knowledge Retrieval";
      } else if (line.toLowerCase().startsWith("final") || line.toLowerCase().startsWith("conclusion")) {
        title = "Diagnostic Synthesis";
      }

      return {
        id: index,
        title,
        content,
      };
    });
  };

  const steps = formatRationaleSteps(rationale || "No clinical reasoning trace was provided by the coding agent.");

  return (
    <div
      ref={contentRef}
      className={cn(
        "border rounded-xl transition-all duration-300 overflow-hidden shadow-sm",
        isOpen
          ? "border-border-strong bg-bg-secondary"
          : "border-border-subtle bg-bg-secondary/40 hover:border-border-default hover:bg-bg-secondary"
      )}
    >
      {/* Collapsible Header */}
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="w-full px-5 py-4 flex items-center justify-between gap-4 select-none outline-none focus:bg-bg-tertiary/20 focus-visible:ring-2 focus-visible:ring-accent-primary focus-visible:ring-offset-2 focus-visible:ring-offset-bg-secondary rounded-t-xl"
        aria-expanded={isOpen}
      >
        <div className="flex items-center gap-3 min-w-0">
          <BrainCircuit className="w-5 h-5 text-accent-primary shrink-0" />
          <div className="text-left min-w-0">
            <h3 className="text-sm font-sans font-semibold text-text-primary">
              Clinical Reasoning Trace
            </h3>
            <p className="text-xs text-text-secondary truncate mt-0.5">
              Click to view step-by-step diagnostic logic
            </p>
          </div>
        </div>

        {/* Badges and Toggle */}
        <div className="flex items-center gap-2.5 shrink-0">
          <div className="hidden sm:flex items-center gap-2">
            <Badge variant="info" className="flex items-center gap-1 font-mono text-[10px] uppercase">
              <Activity className="w-3 h-3" />
              <span>{iterationCount} {iterationCount === 1 ? "iteration" : "iterations"}</span>
            </Badge>
            <Badge variant="success" className="flex items-center gap-1 font-mono text-[10px] uppercase">
              <Database className="w-3 h-3" />
              <span>{retrievedDocsCount} {retrievedDocsCount === 1 ? "doc" : "docs"} retrieved</span>
            </Badge>
          </div>

          <motion.div
            animate={{ rotate: isOpen ? 180 : 0 }}
            transition={{ duration: 0.25, ease: "easeInOut" }}
            className="text-text-secondary"
          >
            <ChevronDown className="w-4 h-4" />
          </motion.div>
        </div>
      </button>

      {/* Expanded Content Panel */}
      <AnimatePresence initial={false}>
        {isOpen && (
          <motion.div
            initial={{ height: 0 }}
            animate={{ height: "auto" }}
            exit={{ height: 0 }}
            transition={{ duration: 0.3, ease: "easeInOut" }}
            className="overflow-hidden"
          >
            <div className="px-5 pb-5 pt-1 border-t border-border-subtle/50 space-y-4">
              {/* Mobile badges fallback */}
              <div className="flex sm:hidden gap-2 pb-2 border-b border-border-subtle/30">
                <Badge variant="info" className="flex items-center gap-1 font-mono text-[10px] uppercase">
                  <Activity className="w-3 h-3" />
                  <span>{iterationCount} iter</span>
                </Badge>
                <Badge variant="success" className="flex items-center gap-1 font-mono text-[10px] uppercase">
                  <Database className="w-3 h-3" />
                  <span>{retrievedDocsCount} docs</span>
                </Badge>
              </div>

              {/* Rationale Steps / Prose Timeline */}
              <div className="relative pl-4 border-l border-border-default space-y-5 py-2 ml-1.5">
                {steps.map((step, idx) => (
                  <div key={step.id} className="relative group">
                    {/* Circle marker */}
                    <div
                      className={cn(
                        "absolute -left-[21px] top-1.5 w-2.5 h-2.5 rounded-full border bg-bg-secondary transition-all",
                        idx === steps.length - 1
                          ? "border-success bg-success shadow-[0_0_8px_rgba(52,201,123,0.4)]"
                          : "border-accent-primary bg-bg-primary"
                      )}
                    />
                    
                    <div className="space-y-1">
                      <h4 className="text-[11px] font-mono font-semibold uppercase tracking-wider text-text-secondary group-hover:text-accent-primary transition-colors">
                        {step.title}
                      </h4>
                      <p className="text-xs font-sans text-text-primary leading-relaxed">
                        {step.content}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
