import apiClient from "./client";
import type {
  ProcessClaimRequest,
  ProcessClaimResponse,
  IngestDocumentResponse,
  HealthResponse,
} from "./types";

/**
 * Sends a raw claim narrative to the backend agent to process and generate ICD-10 suggestions.
 */
export const processClaim = async (
  request: ProcessClaimRequest
): Promise<ProcessClaimResponse> => {
  const response = await apiClient.post<ProcessClaimResponse>(
    "/api/v1/claims/process",
    request
  );
  return response.data;
};

/**
 * Ingests a clinical file (PDF, DOCX, TXT) and binds it to a claim ID for RAG indexing.
 */
export const ingestDocument = async (
  file: File,
  claimId: string
): Promise<IngestDocumentResponse> => {
  const formData = new FormData();
  formData.append("file", file);
  formData.append("claim_id", claimId);

  const response = await apiClient.post<IngestDocumentResponse>(
    "/api/v1/claims/ingest-document",
    formData,
    {
      headers: {
        "Content-Type": "multipart/form-data",
      },
    }
  );
  return response.data;
};

/**
 * Checks connectivity to backend services (Pinecone, Groq, Kafka).
 */
export const getHealth = async (): Promise<HealthResponse> => {
  const response = await apiClient.get<HealthResponse>("/api/v1/health");
  return response.data;
};
