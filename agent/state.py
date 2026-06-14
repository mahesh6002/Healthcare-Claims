from typing import TypedDict, List, Dict, Any, Optional
from langchain_core.documents import Document

class AgentState(TypedDict):
    """
    State definition for the LangGraph medical claims RAG agent.
    """
    claim_id: str
    claim_text: str
    retrieved_docs: List[Document]
    icd10_suggestions: List[Dict[str, Any]]
    confidence_score: float
    human_review_required: bool
    errors: List[str]
    iteration_count: int
    refined_query: Optional[str]
    rationales: Optional[str]
