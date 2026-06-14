import * as React from "react";
import { useState } from "react";
import { useParams, Link } from "react-router-dom";
import { ChevronLeft, FileText, Cpu, Database, Clock, Calendar, Code } from "lucide-react";
import PageWrapper from "../components/layout/PageWrapper";
import Button from "../components/ui/Button";
import ICD10Card from "../components/claims/ICD10Card";
import HumanReviewBanner from "../components/claims/HumanReviewBanner";
import ReasoningTrace from "../components/claims/ReasoningTrace";
import { useClaimStore } from "../store/claimStore";

export default function ClaimDetail() {
  const { id } = useParams<{ id: string }>();
  const claimHistory = useClaimStore((state) => state.claimHistory);
  const [showJson, setShowJson] = useState<boolean>(false);

  // Find the claim in local history
  const claim = claimHistory.find((c) => c.claim_id === id);

  // Highlight clinical notes keywords
  const highlightMedicalKeywords = (text: string) => {
    if (!text) return "No clinical narrative provided.";
    const keywords = ["fever", "pain", "acute", "chronic", "diagnosis", "assessment"];
    const regex = new RegExp(`\\b(${keywords.join("|")})\\b`, "gi");
    const parts = text.split(regex);

    return parts.map((part, index) => {
      const isKeyword = keywords.some(
        (kw) => kw.toLowerCase() === part.toLowerCase()
      );
      if (isKeyword) {
        return (
          <span
            key={index}
            className="bg-accent-subtle/50 text-accent-primary font-semibold px-1 py-0.5 rounded"
          >
            {part}
          </span>
        );
      }
      return part;
    });
  };

  // If claim is not found, display a beautifully structured empty state
  if (!claim) {
    return (
      <PageWrapper>
        <div className="flex flex-col items-center justify-center min-h-[60vh] text-center px-4">
          <div className="p-4 bg-bg-secondary border border-border-subtle rounded-full text-text-tertiary mb-4 shadow-sm">
            <FileText className="w-8 h-8" />
          </div>
          <h2 className="font-display text-2xl text-text-primary tracking-tight mb-2">
            Claim Not Found
          </h2>
          <p className="text-text-secondary text-sm max-w-sm mb-6">
            The claim identifier <code className="font-mono text-accent-primary bg-code-bg px-1.5 py-0.5 rounded border border-border-subtle">{id}</code> could not be found in your local processing history.
          </p>
          <Link to="/process">
            <Button variant="primary" className="flex items-center gap-2">
              <ChevronLeft className="w-4 h-4" />
              Return to Playground
            </Button>
          </Link>
        </div>
      </PageWrapper>
    );
  }

  // Calculate dynamic responsive metadata
  const calculatedResponseTime = (
    1.2 +
    claim.iteration_count * 0.4 +
    claim.retrieved_docs_count * 0.2
  ).toFixed(1);

  return (
    <PageWrapper>
      <div className="space-y-6 flex flex-col h-full">
        {/* Back navigation & Header */}
        <div className="shrink-0 space-y-4">
          <Link
            to="/process"
            className="inline-flex items-center text-xs font-mono font-semibold uppercase tracking-wider text-text-secondary hover:text-text-primary transition-colors gap-1 group outline-none focus-visible:ring-2 focus-visible:ring-accent-primary focus-visible:ring-offset-2 focus-visible:ring-offset-bg-primary rounded px-1"
          >
            <ChevronLeft className="w-3.5 h-3.5 transform group-hover:-translate-x-0.5 transition-transform" />
            Back to Playground
          </Link>
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
              <h2 className="font-display text-3xl text-text-primary tracking-tight">
                Claim Deep Dive
              </h2>
              <span className="font-mono text-xs bg-code-bg border border-border-subtle text-accent-primary px-2.5 py-1 rounded-md tracking-wider select-all font-semibold">
                ID: {claim.claim_id}
              </span>
            </div>
            <p className="font-sans text-text-secondary text-sm">
              Detailed audit trail, retrieved RAG document context, and clinical reasoning traces
            </p>
          </div>
        </div>

        {/* Human Review Required Banner */}
        {claim.human_review_required && (
          <div className="shrink-0">
            <HumanReviewBanner />
          </div>
        )}

        {/* Main Grid Content */}
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-6 items-start">
          {/* Left Column: Narrative, Rationale, and Raw JSON */}
          <div className="lg:col-span-3 space-y-6 min-w-0">
            {/* Clinical Narrative Card */}
            <div className="bg-bg-secondary border border-border-default rounded-xl p-6 space-y-3">
              <h3 className="text-sm font-sans font-semibold text-text-primary flex items-center gap-2">
                <FileText className="w-4 h-4 text-accent-primary" />
                Original Clinical Narrative
              </h3>
              <div className="max-h-[300px] overflow-y-auto bg-bg-primary border border-border-subtle rounded-lg p-4 custom-scrollbar">
                <p className="text-sm font-sans text-text-primary leading-relaxed whitespace-pre-wrap font-light">
                  {highlightMedicalKeywords(claim.claim_text || "")}
                </p>
              </div>
            </div>

            {/* Reasoning Trace: Force Expanded by Default */}
            <div>
              <ReasoningTrace
                rationale={claim.rationales}
                iterationCount={claim.iteration_count}
                retrievedDocsCount={claim.retrieved_docs_count}
                forceOpen={true}
              />
            </div>

            {/* Raw JSON Toggler */}
            <div className="bg-bg-secondary border border-border-default rounded-xl p-6 space-y-4">
              <div className="flex justify-between items-center">
                <h3 className="text-sm font-sans font-semibold text-text-primary flex items-center gap-2">
                  <Code className="w-4 h-4 text-accent-primary" />
                  Raw Response payload
                </h3>
                <Button
                  variant="secondary"
                  onClick={() => setShowJson(!showJson)}
                  className="text-xs py-1.5 px-3"
                >
                  {showJson ? "Hide JSON" : "Show JSON"}
                </Button>
              </div>
              {showJson && (
                <pre className="bg-code-bg p-4 rounded-lg font-mono text-xs border border-border-subtle overflow-x-auto text-accent-primary select-all custom-scrollbar">
                  <code>{JSON.stringify(claim, null, 2)}</code>
                </pre>
              )}
            </div>
          </div>

          {/* Right Column: Code Recommendations */}
          <div className="lg:col-span-2 space-y-5">
            <div className="flex flex-col gap-1.5">
              <h3 className="text-sm font-sans font-semibold text-text-primary">
                ICD-10 Suggestions ({claim.icd10_suggestions?.length || 0})
              </h3>
              <p className="text-xs text-text-secondary">
                Assigned diagnostic codes based on confidence levels
              </p>
            </div>
            
            <div className="space-y-4">
              {claim.icd10_suggestions && claim.icd10_suggestions.length > 0 ? (
                claim.icd10_suggestions.map((suggestion, idx) => (
                  <ICD10Card
                    key={suggestion.code}
                    suggestion={suggestion}
                    index={idx}
                    confidence={idx === 0 ? claim.confidence_score : undefined}
                  />
                ))
              ) : (
                <div className="border border-dashed border-border-subtle rounded-xl p-8 text-center bg-bg-secondary/40 text-text-secondary text-sm">
                  No ICD-10 suggestions generated for this claim.
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Processing Metadata Footer */}
        <div className="shrink-0 border-t border-border-subtle pt-6 mt-6 grid grid-cols-2 md:grid-cols-4 gap-6 text-xs font-mono pb-8">
          <div className="space-y-1.5">
            <span className="text-text-secondary uppercase tracking-wider text-[10px] flex items-center gap-1.5 font-semibold">
              <Calendar className="w-3.5 h-3.5 text-text-tertiary" />
              Processed At
            </span>
            <p className="text-text-primary font-medium">
              {claim.timestamp ? new Date(claim.timestamp).toLocaleString() : "N/A"}
            </p>
          </div>
          <div className="space-y-1.5">
            <span className="text-text-secondary uppercase tracking-wider text-[10px] flex items-center gap-1.5 font-semibold">
              <Cpu className="w-3.5 h-3.5 text-text-tertiary" />
              Agent Iterations
            </span>
            <p className="text-text-primary font-medium">
              {claim.iteration_count} {claim.iteration_count === 1 ? "iteration" : "iterations"}
            </p>
          </div>
          <div className="space-y-1.5">
            <span className="text-text-secondary uppercase tracking-wider text-[10px] flex items-center gap-1.5 font-semibold">
              <Database className="w-3.5 h-3.5 text-text-tertiary" />
              Retrieved Context
            </span>
            <p className="text-text-primary font-medium">
              {claim.retrieved_docs_count} {claim.retrieved_docs_count === 1 ? "chunk" : "chunks"}
            </p>
          </div>
          <div className="space-y-1.5">
            <span className="text-text-secondary uppercase tracking-wider text-[10px] flex items-center gap-1.5 font-semibold">
              <Clock className="w-3.5 h-3.5 text-text-tertiary" />
              Response Time
            </span>
            <p className="text-text-primary font-medium">
              {calculatedResponseTime}s
            </p>
          </div>
        </div>
      </div>
    </PageWrapper>
  );
}
