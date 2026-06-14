import * as React from "react";
import { useNavigate } from "react-router-dom";
import { formatDistanceToNow } from "date-fns";
import { Activity, ChevronRight, FileText } from "lucide-react";
import { useClaimStore } from "../../store/claimStore";
import { cn } from "../../utils/cn";
import type { ProcessClaimResponse } from "../../api/types";

function RecentActivity() {
  const claimHistory = useClaimStore((state) => state.claimHistory);
  const navigate = useNavigate();

  // Limit to the last 10 claims
  const recentClaims = claimHistory.slice(0, 10);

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

  // Helper to format timestamp safely
  const formatTime = (isoString?: string) => {
    if (!isoString) return "Just now";
    try {
      const date = new Date(isoString);
      // Check for invalid date
      if (isNaN(date.getTime())) return "Just now";
      return formatDistanceToNow(date, { addSuffix: true });
    } catch {
      return "Just now";
    }
  };

  return (
    <div className="bg-bg-secondary border border-border-default rounded-xl p-6 shadow-sm flex flex-col h-[380px] select-none">
      <div className="mb-4 space-y-1">
        <h3 className="text-sm font-sans font-semibold text-text-primary">
          Recent Activity
        </h3>
        <p className="text-xs text-text-secondary">
          Audit feed of the latest claims processed by the engine
        </p>
      </div>

      {recentClaims.length === 0 ? (
        <div className="flex-1 flex flex-col items-center justify-center border border-dashed border-border-subtle rounded-lg bg-bg-primary/20 p-6 text-center">
          <div className="p-3 bg-bg-tertiary border border-border-subtle rounded-full text-text-tertiary mb-3">
            <Activity className="w-5 h-5" />
          </div>
          <h4 className="text-xs font-sans font-semibold text-text-secondary mb-1">
            No Claims Processed Yet
          </h4>
          <p className="text-[11px] text-text-tertiary max-w-[200px] mb-4">
            Processed claims and diagnostic records will appear here.
          </p>
          <button
            onClick={() => navigate("/process")}
            className="text-xs font-sans font-semibold text-accent-primary hover:text-accent-hover flex items-center gap-1 group transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-primary focus-visible:ring-offset-2 focus-visible:ring-offset-bg-secondary rounded"
          >
            Go to playground
            <ChevronRight className="w-3.5 h-3.5 transform group-hover:translate-x-0.5 transition-transform" />
          </button>
        </div>
      ) : (
        <div className="flex-1 overflow-y-auto pr-1 space-y-2.5 custom-scrollbar">
          {recentClaims.map((claim: ProcessClaimResponse) => {
            const topSuggestion = claim.icd10_suggestions?.[0];
            return (
              <div
                key={claim.claim_id}
                role="button"
                tabIndex={0}
                onClick={() => handleRowClick(claim.claim_id)}
                onKeyDown={(e) => handleKeyDown(e, claim.claim_id)}
                className="flex items-center justify-between p-3 rounded-lg border border-border-subtle bg-bg-tertiary/20 hover:bg-bg-tertiary hover:border-border-default transition-all duration-200 cursor-pointer group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-primary focus-visible:ring-offset-2 focus-visible:ring-offset-bg-secondary"
                aria-label={`Claim ${claim.claim_id}, top suggestions ${topSuggestion?.code || 'None'}, confidence ${(claim.confidence_score * 100).toFixed(0)}%`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="p-2 bg-bg-primary border border-border-subtle rounded-md text-text-secondary group-hover:text-accent-primary group-hover:border-accent-primary/25 transition-colors">
                    <FileText className="w-3.5 h-3.5" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs text-text-primary truncate max-w-[80px] sm:max-w-[120px]">
                        {claim.claim_id}
                      </span>
                      {topSuggestion && (
                        <code className="font-mono text-[10px] bg-code-bg px-1.5 py-0.5 rounded text-accent-primary border border-border-subtle tracking-wider font-semibold">
                          {topSuggestion.code}
                        </code>
                      )}
                    </div>
                    <div className="text-[10px] text-text-tertiary font-sans mt-0.5 truncate max-w-[120px] sm:max-w-[180px]">
                      {topSuggestion?.description || "No ICD-10 suggestions"}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <div className="flex flex-col items-end gap-1">
                    <span
                      className={cn(
                        "text-[10px] font-mono font-bold px-1.5 py-0.5 rounded border leading-none",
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
  );
}

export default React.memo(RecentActivity);
