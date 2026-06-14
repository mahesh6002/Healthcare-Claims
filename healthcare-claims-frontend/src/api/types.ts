export interface ICD10Suggestion {
  code: string;
  description: string;
  justification: string;
}

export interface ProcessClaimRequest {
  claim_id: string;
  claim_text: string;
}

export interface ProcessClaimResponse {
  claim_id: string;
  icd10_suggestions: ICD10Suggestion[];
  confidence_score: number;
  rationales: string;
  human_review_required: boolean;
  errors: string[];
  iteration_count: number;
  retrieved_docs_count: number;
  timestamp?: string;
  claim_text?: string;
}

export interface ServiceStatus {
  status: "healthy" | "unhealthy";
  error: string | null;
}

export interface HealthResponse {
  status: "healthy" | "unhealthy";
  services: {
    pinecone: ServiceStatus;
    groq: ServiceStatus;
    kafka: ServiceStatus;
  };
}

export interface IngestDocumentResponse {
  claim_id: string;
  filename?: string;
  chunks_ingested: number;
  status: string;
}
