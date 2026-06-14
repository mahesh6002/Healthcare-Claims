import * as React from "react";
import { useNavigate } from "react-router-dom";
import { formatDistanceToNow } from "date-fns";
import { FileText, ChevronRight, Activity, WifiOff, Trash2 } from "lucide-react";
import PageWrapper from "../components/layout/PageWrapper";
import { useClaimStore } from "../store/claimStore";
import { useSystemHealth } from "../hooks/useSystemHealth";
import { cn } from "../utils/cn";
import Button from "../components/ui/Button";
import type { ProcessClaimResponse } from "../api/types";

export default function History() {
  const { claimHistory, clearHistory } = useClaimStore();
  const { error: systemError, refetch } = useSystemHealth();
  const navigate = useNavigate();

  const handleRowClick = (claimId: string) => {
    navigate(`/claims/${claimId}`);
  };

  const handleKeyDown = (e: React.KeyboardEvent, claimId: string) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      handleRowClick(claimId);
    }
  };

  const getConfidenceBadgeStyles = (score: number) => {
    if (score >= 0.8) {
      return "bg-success/10 text-success border-success/20";
    }
    if (score >= 0.6) {
      return "bg-warning/10 text-warning border-warning/20";
    }
    return "bg-danger/10 text-danger border-danger/20";
  };

  const formatTime = (isoString?: string) => {
    if (!isoString) return "Just now";
    try {
      const date = new Date(isoString);
      if (isNaN(date.getTime())) return "Just now";
      return formatDistanceToNow(date, { addSuffix: true });
    } catch {
      return "Just now";
    }
  };

  return (
    <PageWrapper>
      <div className="space-y-6 flex flex-col h-full max-w-4xl">
        {/* Page Header */}
        <div className="shrink-0 flex items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="font-display text-3xl text-text-primary tracking-tight">
              Claim History
            </h2>
            <p className="font-sans text-text-secondary text-sm">
              Review and audit previously processed medical claims, extracted ICD-10 codes, and reasoning structures.
            </p>
          </div>
          {claimHistory.length > 0 && (
            <Button
              variant="danger"
              onClick={clearHistory}
              className="text-xs py-2 px-3 flex items-center gap-1.5 font-sans"
              aria-label="Clear history log"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Clear Log</span>
            </Button>
          )}
        </div>

        {/* Offline Warning Banner */}
        {systemError && (
          <div className="bg-danger-subtle/20 border border-danger/30 rounded-xl p-4 flex items-center justify-between text-danger animate-fade-in shrink-0">
            <div className="flex items-center gap-3">
              <WifiOff className="w-5 h-5 shrink-0" />
              <div className="text-xs font-sans">
                <span className="font-semibold block">System Offline</span>
                <span className="text-text-secondary">Suggestive coding is unavailable. You are viewing cached claims locally.</span>
              </div>
            </div>
            <button
              onClick={refetch}
              className="text-xs font-mono font-semibold underline hover:text-accent-hover transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-danger focus-visible:ring-offset-2 focus-visible:ring-offset-bg-primary/20"
            >
              Reconnect
            </button>
          </div>
        )}

        {/* Main List */}
        <div className="flex-1 min-h-0 bg-bg-secondary border border-border-default rounded-xl p-6 shadow-xl flex flex-col">
          {claimHistory.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center select-none">
              <div className="p-4 bg-bg-tertiary border border-border-subtle rounded-full text-text-tertiary mb-4">
                <Activity className="w-8 h-8" />
              </div>
              <h3 className="text-base font-sans font-semibold text-text-primary mb-1">
                No Past Claims Found
              </h3>
              <p className="text-xs text-text-secondary max-w-sm leading-relaxed mb-6 font-sans">
                You haven't processed any claims in this session yet. Submit a new medical chart to get started.
              </p>
              <Button
                variant="primary"
                onClick={() => navigate("/process")}
                className="flex items-center gap-1.5"
              >
                Go to playground
                <ChevronRight className="w-4 h-4" />
              </Button>
            </div>
          ) : (
            <div className="flex-1 overflow-y-auto space-y-3 pr-1 custom-scrollbar">
              {claimHistory.map((claim: ProcessClaimResponse) => {
                const topSuggestion = claim.icd10_suggestions?.[0];
                return (
                  <div
                    key={claim.claim_id}
                    role="button"
                    tabIndex={0}
                    onClick={() => handleRowClick(claim.claim_id)}
                    onKeyDown={(e) => handleKeyDown(e, claim.claim_id)}
                    className="flex items-center justify-between p-3.5 rounded-lg border border-border-subtle bg-bg-tertiary/10 hover:bg-bg-tertiary hover:border-border-default transition-all duration-200 cursor-pointer group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-primary focus-visible:ring-offset-2 focus-visible:ring-offset-bg-secondary"
                    aria-label={`Claim ${claim.claim_id}, top code ${topSuggestion?.code || 'None'}, confidence ${(claim.confidence_score * 100).toFixed(0)}%`}
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <div className="p-2.5 bg-bg-primary border border-border-subtle rounded-md text-text-secondary group-hover:text-accent-primary group-hover:border-accent-primary/25 transition-colors">
                        <FileText className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2.5">
                          <span className="font-mono text-xs text-text-primary truncate max-w-[120px] sm:max-w-[200px]">
                            {claim.claim_id}
                          </span>
                          {topSuggestion && (
                            <code className="font-mono text-[10px] bg-code-bg px-2 py-0.5 rounded text-accent-primary border border-border-subtle tracking-wider font-semibold">
                              {topSuggestion.code}
                            </code>
                          )}
                        </div>
                        <div className="text-xs text-text-secondary font-sans mt-1 truncate max-w-[200px] sm:max-w-[320px]">
                          {topSuggestion?.description || "No Suggestions Generated"}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-4 shrink-0">
                      <div className="flex flex-col items-end gap-1 font-mono">
                        <span
                          className={cn(
                            "text-[10px] font-bold px-2 py-0.5 rounded border leading-none",
                            getConfidenceBadgeStyles(claim.confidence_score)
                          )}
                        >
                          {(claim.confidence_score * 100).toFixed(0)}%
                        </span>
                        <span className="text-[9px] font-sans text-text-tertiary">
                          {formatTime(claim.timestamp)}
                        </span>
                      </div>
                      <ChevronRight className="w-4 h-4 text-text-tertiary group-hover:text-text-primary transform group-hover:translate-x-0.5 transition-all" />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </PageWrapper>
  );
}
