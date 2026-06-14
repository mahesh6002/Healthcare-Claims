import json
from typing import Dict, Any, List
from langchain_core.messages import SystemMessage, HumanMessage
from langchain_groq import ChatGroq
from langchain_core.documents import Document

from agent.state import AgentState
from config.settings import settings
from retrieval.retriever import retrieve_context
from prompts.system_prompt import ICD10_AGENT_SYSTEM_PROMPT
from prompts.templates import HUMAN_PROMPT_TEMPLATE
import structlog

logger = structlog.get_logger()

def retrieve_node(state: AgentState) -> Dict[str, Any]:
    """
    Retrieves relevant clinical context and coding guidelines from Pinecone.
    """
    claim_id = state.get("claim_id", "unknown")
    claim_text = state.get("claim_text", "")
    refined_query = state.get("refined_query")
    iteration_count = state.get("iteration_count", 0)
    
    # Use refined query if available (from previous iteration), otherwise use raw claim text
    query = refined_query if refined_query else claim_text
    
    logger.info("Executing retrieve_node", claim_id=claim_id, query=query[:100], iteration=iteration_count)
    
    try:
        # Retrieve context from Pinecone
        new_docs = retrieve_context(
            query=query,
            settings=settings,
            top_k=settings.retrieval_top_k,
            filter_metadata={"claim_id": claim_id}
        )
        
        # Combine existing and new docs, filtering out duplicates by page_content
        existing_docs = state.get("retrieved_docs", [])
        all_docs = list(existing_docs)
        existing_contents = {doc.page_content for doc in existing_docs}
        
        for doc in new_docs:
            if doc.page_content not in existing_contents:
                all_docs.append(doc)
                existing_contents.add(doc.page_content)
                
        logger.info("Retrieve node complete", docs_retrieved=len(new_docs), total_docs=len(all_docs))
        
        return {
            "retrieved_docs": all_docs,
            "iteration_count": iteration_count + 1
        }
    except Exception as e:
        logger.error("Error in retrieve_node", error=str(e), claim_id=claim_id)
        existing_errors = state.get("errors", [])
        return {
            "errors": existing_errors + [f"Retrieval error: {str(e)}"],
            "iteration_count": iteration_count + 1
        }

def generate_suggestions_node(state: AgentState) -> Dict[str, Any]:
    """
    Queries ChatGroq to recommend ICD-10 codes, confidence scores, and rationales.
    """
    claim_id = state.get("claim_id", "unknown")
    claim_text = state.get("claim_text", "")
    retrieved_docs = state.get("retrieved_docs", [])
    
    # Format the retrieved documents into context text
    context_text = ""
    for i, doc in enumerate(retrieved_docs):
        source = doc.metadata.get("source", "unknown")
        context_text += f"\n[Document {i+1} - Source: {source}]\n{doc.page_content}\n"
        
    if not context_text:
        context_text = "No additional guidelines or clinical notes found in vector store."
        
    human_content = HUMAN_PROMPT_TEMPLATE.format(
        claim_text=claim_text,
        context_text=context_text
    )
    
    logger.info("Executing generate_suggestions_node", claim_id=claim_id, docs_count=len(retrieved_docs))
    
    try:
        # Initialize ChatGroq LLM with JSON output formatting
        llm = ChatGroq(
            model=settings.groq_model,
            api_key=settings.groq_api_key.get_secret_value(),
            temperature=0.0,  # Maximize determinism and coding precision
            model_kwargs={"response_format": {"type": "json_object"}}
        )
        
        messages = [
            SystemMessage(content=ICD10_AGENT_SYSTEM_PROMPT),
            HumanMessage(content=human_content)
        ]
        
        response = llm.invoke(messages)
        raw_output = response.content.strip()
        
        # Parse the structured JSON response
        data = json.loads(raw_output)
        
        icd10_suggestions = data.get("icd10_suggestions", [])
        confidence_score = float(data.get("confidence_score", 0.0))
        rationales = data.get("rationales", "")
        refined_query = data.get("refined_query", "")
        
        logger.info(
            "Generation suggestions successful",
            claim_id=claim_id,
            suggestion_count=len(icd10_suggestions),
            confidence=confidence_score
        )
        
        return {
            "icd10_suggestions": icd10_suggestions,
            "confidence_score": confidence_score,
            "rationales": rationales,
            "refined_query": refined_query if refined_query else None
        }
        
    except Exception as e:
        logger.error("Error in generate_suggestions_node", error=str(e), claim_id=claim_id)
        existing_errors = state.get("errors", [])
        return {
            "icd10_suggestions": [],
            "confidence_score": 0.0,
            "rationales": None,
            "refined_query": None,
            "errors": existing_errors + [f"Generation error: {str(e)}"]
        }

def flag_review_node(state: AgentState) -> Dict[str, Any]:
    """
    Flags the current claim state as requiring human review due to low confidence or errors.
    """
    claim_id = state.get("claim_id", "unknown")
    logger.info("Executing flag_review_node: Claim requires human review", claim_id=claim_id)
    return {
        "human_review_required": True
    }

