import { useState } from "react";
import { useClaimStore } from "../store/claimStore";
import { processClaim, ingestDocument } from "../api/claims";
import { toast } from "react-hot-toast";
import type { ProcessClaimResponse, IngestDocumentResponse } from "../api/types";

export function useClaim() {
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  
  const setCurrentClaim = useClaimStore((state) => state.setCurrentClaim);
  const addClaimToHistory = useClaimStore((state) => state.addClaimToHistory);

  const processClaimNarrative = async (
    claimId: string,
    claimText: string
  ): Promise<ProcessClaimResponse | null> => {
    setIsLoading(true);
    setError(null);
    try {
      const response = await processClaim({ claim_id: claimId, claim_text: claimText });
      const responseWithText = { ...response, claim_text: claimText };
      setCurrentClaim(responseWithText);
      addClaimToHistory(responseWithText);
      toast.success("Claim processed successfully.", {
        id: "claim-process-success",
      });
      return response;
    } catch (err: any) {
      const errMsg =
        err.response?.data?.detail || err.message || "Failed to process claim.";
      setError(errMsg);
      return null;
    } finally {
      setIsLoading(false);
    }
  };

  const uploadClaimDocument = async (
    file: File,
    claimId: string
  ): Promise<IngestDocumentResponse | null> => {
    setIsLoading(true);
    setError(null);
    try {
      const response = await ingestDocument(file, claimId);
      toast.success("Document ingested and indexed successfully.", {
        id: "doc-ingest-success",
      });
      return response;
    } catch (err: any) {
      const errMsg =
        err.response?.data?.detail || err.message || "Failed to ingest document.";
      setError(errMsg);
      return null;
    } finally {
      setIsLoading(false);
    }
  };

  return {
    processClaimNarrative,
    uploadClaimDocument,
    isLoading,
    error,
  };
}
