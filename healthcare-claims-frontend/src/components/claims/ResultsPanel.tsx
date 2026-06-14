import * as React from "react";
import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Download,
  Copy,
  Check,
  Brain,
  Sparkles,
  FileSearch,
  CheckCircle,
  Database,
  ArrowRight,
} from "lucide-react";
import { toast } from "react-hot-toast";
import type { ProcessClaimResponse } from "../../api/types";
import { cn } from "../../utils/cn";
import ICD10Card from "./ICD10Card";
import HumanReviewBanner from "./HumanReviewBanner";
import ReasoningTrace from "./ReasoningTrace";
import ConfidenceBar from "../ui/ConfidenceBar";
import Skeleton from "../ui/Skeleton";
import Button from "../ui/Button";
import Badge from "../ui/Badge";

export interface ResultsPanelProps {
  claim: ProcessClaimResponse | null;
  isLoading: boolean;
  error: string | null;
}

export default function ResultsPanel({
  claim,
  isLoading,
  error,
}: ResultsPanelProps) {
  const [copiedAll, setCopiedAll] = useState<boolean>(false);
  const [statusText, setStatusText] = useState<string>("Retrieving context...");
  const [reasoningForceOpen, setReasoningForceOpen] = useState<boolean>(false);

  // 1.5s Interval status text cycler during loading
  useEffect(() => {
    if (!isLoading) return;
    
    const statuses = ["Retrieving context...", "Reasoning...", "Generating codes..."];
    let currentIndex = 0;
    setStatusText(statuses[0]);

    const interval = setInterval(() => {
      currentIndex = (currentIndex + 1) % statuses.length;
      setStatusText(statuses[currentIndex]);
    }, 1500);

    return () => clearInterval(interval);
  }, [isLoading]);

  // Export JSON payload as a file download
  const handleExportJSON = () => {
    if (!claim) return;
    try {
      const jsonString = JSON.stringify(claim, null, 2);
      const blob = new Blob([jsonString], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `claim-iq-result-${claim.claim_id}.json`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      
      toast.success("JSON configuration exported successfully.", {
        id: "export-success",
        style: {
          background: "var(--bg-elevated)",
          color: "var(--text-primary)",
          border: "1px solid var(--border-default)",
        },
      });
    } catch (err) {
      console.error("Failed to export JSON file", err);
      toast.error("Failed to export JSON results.");
    }
  };

  // Copy all suggested codes comma-separated
  const handleCopyAllCodes = async () => {
    if (!claim || !claim.icd10_suggestions.length) return;
    const codeList = claim.icd10_suggestions.map((s) => s.code).join(", ");
    try {
      await navigator.clipboard.writeText(codeList);
      setCopiedAll(true);
      toast.success("All codes copied to clipboard", {
        id: "copy-all-success",
        style: {
          background: "var(--bg-elevated)",
          color: "var(--text-primary)",
          border: "1px solid var(--border-default)",
        },
      });
      setTimeout(() => setCopiedAll(false), 2000);
    } catch (err) {
      console.error("Failed to copy codes", err);
      toast.error("Failed to copy codes to clipboard");
    }
  };

  const handleScrollToReasoning = () => {
    setReasoningForceOpen(true);
    // Reset forceOpen so it can be re-triggered
    setTimeout(() => setReasoningForceOpen(false), 500);
  };

  // State 1: Loading
  if (isLoading) {
    return (
      <div className="bg-bg-secondary border border-border-default rounded-xl p-6 shadow-xl relative min-h-[500px] flex flex-col overflow-hidden">
        {/* Continuous Scanning Animation - Horizontal sweep from top to bottom */}
        <div className="absolute inset-0 pointer-events-none z-10">
          <motion.div
            initial={{ y: "-10%" }}
            animate={{ y: "1100%" }}
            transition={{
              duration: 2.2,
              repeat: Infinity,
              ease: "easeInOut",
            }}
            className="w-full h-1 bg-gradient-to-r from-transparent via-accent-primary to-transparent opacity-80 shadow-[0_0_10px_var(--accent-primary)]"
          />
        </div>

        {/* Loading status details */}
        <div className="flex flex-col items-center justify-center py-6 text-center border-b border-border-subtle mb-6 select-none shrink-0" role="status" aria-live="polite" aria-label="Analyzing claim narrative">
          <div className="relative flex items-center justify-center mb-3">
            <div className="w-12 h-12 rounded-full border border-accent-primary/20 border-t-accent-primary animate-spin" />
            <Brain className="w-5.5 h-5.5 text-accent-primary absolute animate-pulse" />
          </div>
          <span className="text-sm font-sans font-medium text-text-primary">
            Analyzing clinical narrative...
          </span>
          <span className="text-xs font-mono text-accent-hover mt-1 h-4 min-w-[150px]">
            {statusText}
          </span>
        </div>

        {/* 3 Skeleton Cards */}
        <div className="flex-1 space-y-4" role="status" aria-label="Loading suggestions placeholder">
          {[1, 2, 3].map((i) => (
            <div key={i} className="border border-border-subtle rounded-xl p-5 bg-bg-secondary/60 space-y-3.5">
              <div className="flex items-center gap-3">
                <Skeleton className="h-6 w-20 rounded" />
                <Skeleton className="h-5 w-40 rounded" />
              </div>
              <Skeleton className="h-4 w-full rounded" />
              <Skeleton className="h-3.5 w-5/6 rounded" />
              <div className="border-t border-border-subtle/50 pt-2.5 space-y-1.5">
                <Skeleton className="h-2 w-full rounded-full" />
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // State 2: Error
  if (error) {
    return (
      <div className="bg-bg-secondary border border-danger/25 rounded-xl p-8 shadow-xl min-h-[500px] flex flex-col items-center justify-center text-center animate-fade-in">
        <div className="p-4 bg-danger/10 text-danger rounded-full mb-4">
          <FileSearch className="w-8 h-8" />
        </div>
        <h3 className="text-lg font-sans font-semibold text-text-primary">
          Processing Execution Error
        </h3>
        <p className="text-sm text-text-secondary mt-2 max-w-md leading-relaxed font-sans">
          The agent graph failed to complete parsing of the clinical details. Details:
        </p>
        <div className="mt-4 bg-danger-subtle/20 border border-danger/20 rounded-lg p-3 max-w-md w-full">
          <p className="text-xs font-mono text-danger text-left break-words">
            {error}
          </p>
        </div>
      </div>
    );
  }

  // State 3: Results
  if (claim && claim.icd10_suggestions) {
    const hasSuggestions = claim.icd10_suggestions.length > 0;
    return (
      <div className="bg-bg-secondary border border-border-default rounded-xl p-6 shadow-xl flex flex-col h-full animate-fade-in max-h-[calc(100vh-140px)] overflow-y-auto">
        
        {/* Human Review Banner */}
        {claim.human_review_required && (
          <HumanReviewBanner onViewReasoning={handleScrollToReasoning} />
        )}

        {/* Result Header Stats */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 pb-5 border-b border-border-subtle mb-5 shrink-0">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-accent-primary" />
              <h3 className="text-sm font-mono font-semibold uppercase tracking-wider text-text-secondary">
                Diagnosis Coding Results
              </h3>
            </div>
            <p className="text-xs text-text-tertiary">
              Generated for Claim: <span className="font-mono text-text-secondary select-all">{claim.claim_id}</span>
            </p>
          </div>

          <div className="flex items-center gap-2.5 self-stretch md:self-auto">
            <Button
              type="button"
              variant="secondary"
              onClick={handleCopyAllCodes}
              disabled={!hasSuggestions}
              className="flex-1 md:flex-initial py-1.5 px-3 flex items-center justify-center gap-1.5 text-xs font-sans"
            >
              {copiedAll ? (
                <>
                  <Check className="w-3.5 h-3.5 text-success" />
                  <span>Codes Copied</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copy All Codes</span>
                </>
              )}
            </Button>
            <Button
              type="button"
              variant="secondary"
              onClick={handleExportJSON}
              className="flex-1 md:flex-initial py-1.5 px-3 flex items-center justify-center gap-1.5 text-xs font-sans"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export JSON</span>
            </Button>
          </div>
        </div>

        {/* Main Suggesions List */}
        <div className="flex-1 space-y-4 mb-6">
          {hasSuggestions ? (
            claim.icd10_suggestions.map((suggestion, index) => (
              <ICD10Card
                key={`${suggestion.code}-${index}`}
                suggestion={suggestion}
                index={index}
                isHighlighted={index === 0}
              />
            ))
          ) : (
            <div className="py-12 flex flex-col items-center justify-center text-center">
              <p className="text-sm text-text-secondary font-sans font-medium">
                No ICD-10 suggestions could be extracted.
              </p>
              <p className="text-xs text-text-tertiary font-sans mt-1">
                Please refine clinical notes and try again.
              </p>
            </div>
          )}
        </div>

        {/* Global Stats Footer */}
        {hasSuggestions && (
          <div className="mt-auto border-t border-border-subtle pt-5 space-y-5 shrink-0">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 bg-bg-primary/50 rounded-xl p-4 border border-border-subtle/50">
              <div className="space-y-1">
                <span className="text-[10px] font-mono font-medium text-text-secondary uppercase tracking-wider block">
                  Overall Confidence
                </span>
                <div className="flex items-center gap-2">
                  <span className={cn(
                    "text-xl font-display font-semibold",
                    claim.confidence_score >= 0.8
                      ? "text-success"
                      : claim.confidence_score >= 0.6
                      ? "text-warning"
                      : "text-danger"
                  )}>
                    {(claim.confidence_score * 100).toFixed(0)}%
                  </span>
                  <div className="flex-1 min-w-[60px] max-w-[120px]">
                    <ConfidenceBar value={claim.confidence_score} showLabel={false} size="sm" />
                  </div>
                </div>
              </div>

              <div className="space-y-1">
                <span className="text-[10px] font-mono font-medium text-text-secondary uppercase tracking-wider block">
                  Agent Iterations
                </span>
                <span className="text-sm font-sans font-semibold text-text-primary flex items-center gap-1.5 mt-0.5">
                  <span className="w-2 h-2 rounded-full bg-accent-primary animate-pulse" />
                  {claim.iteration_count ?? 1} Iteration
                </span>
              </div>

              <div className="col-span-2 sm:col-span-1 space-y-1">
                <span className="text-[10px] font-mono font-medium text-text-secondary uppercase tracking-wider block">
                  Retrieved Knowledge
                </span>
                <span className="text-sm font-sans font-semibold text-text-primary flex items-center gap-1.5 mt-0.5">
                  <Database className="w-3.5 h-3.5 text-success" />
                  {claim.retrieved_docs_count ?? 3} Document Chunks
                </span>
              </div>
            </div>

            {/* Reasoning Trace accordion */}
            {claim.rationales && (
              <ReasoningTrace
                rationale={claim.rationales}
                iterationCount={claim.iteration_count ?? 1}
                retrievedDocsCount={claim.retrieved_docs_count ?? 3}
                forceOpen={reasoningForceOpen}
              />
            )}
          </div>
        )}
      </div>
    );
  }

  // State 4: Empty State
  return (
    <div className="bg-bg-secondary border border-border-default rounded-xl p-8 shadow-xl min-h-[500px] flex flex-col items-center justify-center text-center select-none animate-fade-in">
      <div className="w-20 h-20 rounded-full border border-border-subtle bg-bg-tertiary/40 flex items-center justify-center mb-6 text-text-secondary shadow-[inset_0_4px_16px_rgba(0,0,0,0.4)]">
        {/* Custom Clinical Illustration (SVG) */}
        <svg
          width="40"
          height="40"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="text-text-secondary opacity-70 animate-pulse-slow"
        >
          <path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />
          <circle cx="12" cy="12" r="10" strokeDasharray="4 4" className="stroke-accent-primary/50" />
        </svg>
      </div>

      <h3 className="text-base font-sans font-semibold text-text-primary">
        Clinical Coding Engine Idle
      </h3>
      <p className="text-xs text-text-secondary mt-2 max-w-xs leading-relaxed font-sans">
        Submit a clinical narrative or ingest an oncology chart using the input panel to initiate automatic ICD-10 extraction.
      </p>
      
      <div className="flex items-center gap-1.5 text-[10px] font-mono text-text-tertiary uppercase tracking-widest mt-6">
        <span>Ready for analysis</span>
        <span className="w-1.5 h-1.5 rounded-full bg-success animate-pulse" />
      </div>
    </div>
  );
}
