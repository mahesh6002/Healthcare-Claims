from pydantic import BaseModel, Field
from typing import List, Optional

class ClaimProcessRequest(BaseModel):
    claim_id: str = Field(..., description="Unique claim identifier", json_schema_extra={"example": "CLM-402"})
    claim_text: str = Field(..., description="Raw clinical notes and narrative of the claim", json_schema_extra={"example": "Patient presented with cough, chest congestion, diagnosed with acute bronchitis."})

class Icd10Suggestion(BaseModel):
    code: str = Field(..., description="ICD-10-CM diagnosis code", json_schema_extra={"example": "J20.9"})
    description: str = Field(..., description="Official description of the code", json_schema_extra={"example": "Acute bronchitis, unspecified"})
    justification: str = Field(..., description="Direct quote or clinical text reference justifying selection", json_schema_extra={"example": "diagnosed with acute bronchitis"})

class ClaimProcessResponse(BaseModel):
    claim_id: str = Field(..., description="Unique claim identifier")
    icd10_suggestions: List[Icd10Suggestion] = Field(default_factory=list, description="Assigned diagnosis code recommendations")
    confidence_score: float = Field(..., description="Agent confidence score between 0.0 and 1.0")
    rationales: Optional[str] = Field(None, description="Summary explanation of clinical coding choices")
    human_review_required: bool = Field(..., description="True if confidence is low (<0.80) or errors occurred")
    errors: List[str] = Field(default_factory=list, description="List of processing or network warning errors")

class DocumentIngestResponse(BaseModel):
    claim_id: str = Field(..., description="Associated claim identifier")
    filename: str = Field(..., description="Original filename of uploaded document")
    chunk_count: int = Field(..., description="Number of text chunks split and loaded into vector database")
    status: str = Field(..., description="Status description of the ingestion operation")
