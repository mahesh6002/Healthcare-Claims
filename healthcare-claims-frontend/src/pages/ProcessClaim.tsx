import * as React from "react";
import PageWrapper from "../components/layout/PageWrapper";
import ClaimInput from "../components/claims/ClaimInput";
import ResultsPanel from "../components/claims/ResultsPanel";
import { useClaim } from "../hooks/useClaim";
import { useClaimStore } from "../store/claimStore";
import { useSystemHealth } from "../hooks/useSystemHealth";
import { AlertTriangle } from "lucide-react";

export default function ProcessClaim() {
  const { processClaimNarrative, uploadClaimDocument, isLoading, error } = useClaim();
  const currentClaim = useClaimStore((state) => state.currentClaim);
  const { healthData, error: healthError } = useSystemHealth();
  const isOffline = healthData?.status === "unhealthy" || !!healthError;

  const handleSubmitNarrative = async (claimId: string, claimText: string) => {
    if (isOffline) return;
    await processClaimNarrative(claimId, claimText);
  };

  const handleSubmitFile = async (claimId: string, file: File) => {
    if (isOffline) return;
    // 1. Ingest document chunks into Pinecone
    const ingestRes = await uploadClaimDocument(file, claimId);
    if (ingestRes) {
      // 2. Process clinical narrative with a prompt referencing the ingested document
      await processClaimNarrative(
        claimId,
        `Ingested document: ${file.name}. Please retrieve its contents and assign appropriate ICD-10-CM codes.`
      );
    }
  };

  return (
    <PageWrapper>
      <div className="space-y-6 flex flex-col h-full">
        {/* Page Header */}
        <div className="shrink-0 space-y-1">
          <h2 className="font-display text-3xl text-text-primary tracking-tight">
            Process Claim
          </h2>
          <p className="font-sans text-text-secondary text-sm">
            AI-powered ICD-10 coding in seconds
          </p>
        </div>

        {/* Offline Warning Banner */}
        {isOffline && (
          <div className="w-full border border-danger/30 bg-danger-subtle/10 rounded-xl p-4 flex items-center gap-3 shadow-[0_4px_20px_rgba(240,82,82,0.05)] animate-fade-in shrink-0">
            <div className="p-2 bg-danger/10 text-danger rounded-lg shrink-0">
              <AlertTriangle className="w-5 h-5 animate-pulse" />
            </div>
            <div className="space-y-0.5 text-left">
              <h4 className="text-xs font-sans font-semibold text-text-primary">
                System Offline
              </h4>
              <p className="text-[11px] font-sans text-text-secondary">
                The ClaimIQ backend is currently unreachable. Suggestions and document indexing are disabled until a connection is restored.
              </p>
            </div>
          </div>
        )}

        {/* Dashboard columns layout */}
        <div className="flex-1 grid grid-cols-1 lg:grid-cols-2 gap-6 min-h-0">
          <div className="min-h-0">
            <ClaimInput
              onSubmit={handleSubmitNarrative}
              onFileSubmit={handleSubmitFile}
              isLoading={isLoading}
              isOffline={isOffline}
            />
          </div>
          <div className="min-h-0">
            <ResultsPanel
              claim={currentClaim}
              isLoading={isLoading}
              error={error}
            />
          </div>
        </div>
      </div>
    </PageWrapper>
  );
}
