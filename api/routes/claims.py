from fastapi import APIRouter, HTTPException, UploadFile, File, Form
from api.schemas import ClaimProcessRequest, ClaimProcessResponse, DocumentIngestResponse
from agent.graph import create_agent_graph
from ingestion.document_loader import load_document
from ingestion.chunker import split_documents
from ingestion.embedder import embed_and_upsert
from config.settings import settings
from kafka.producer import publish_message
import structlog

logger = structlog.get_logger()
router = APIRouter(prefix="/claims", tags=["claims"])

# Instantiate the agent graph
agent_graph = create_agent_graph()

@router.post("/process", response_model=ClaimProcessResponse)
async def process_claim(request: ClaimProcessRequest):
    """
    Synchronously runs the LangGraph Agentic RAG workflow on clinical claim narrative
    to assign recommended ICD-10-CM codes.
    """
    logger.info("Received claim process request", claim_id=request.claim_id)
    
    initial_state = {
        "claim_id": request.claim_id,
        "claim_text": request.claim_text,
        "retrieved_docs": [],
        "icd10_suggestions": [],
        "confidence_score": 0.0,
        "human_review_required": False,
        "errors": [],
        "iteration_count": 0,
        "refined_query": None,
        "rationales": None
    }
    
    try:
        config = {"configurable": {"thread_id": f"fastapi-{request.claim_id}"}}
        # Run graph execution synchronously
        final_state = agent_graph.invoke(initial_state, config)
        
        # Handle formatting suggestions output from state
        suggestions = final_state.get("icd10_suggestions", [])
        confidence = final_state.get("confidence_score", 0.0)
        human_review = final_state.get("human_review_required", False)
        errors = final_state.get("errors", [])
        rationales = final_state.get("rationales")
        
        # Determine if human review is needed based on confidence score threshold (< 0.80) or errors
        if confidence < 0.80 or errors:
            human_review = True
            
        logger.info("Claim processing complete", claim_id=request.claim_id, confidence=confidence, human_review=human_review)
        
        response_data = ClaimProcessResponse(
            claim_id=request.claim_id,
            icd10_suggestions=suggestions,
            confidence_score=confidence,
            rationales=rationales,
            human_review_required=human_review,
            errors=errors
        )
        
        # Publish to Kafka output topic
        try:
            publish_message(
                topic=settings.kafka_output_topic,
                key=request.claim_id,
                payload=response_data.model_dump()
            )
            logger.info("Published claim recommendations to Kafka", topic=settings.kafka_output_topic, claim_id=request.claim_id)
        except Exception as k_err:
            logger.warning("Kafka publishing skipped or failed", error=str(k_err), topic=settings.kafka_output_topic)
            
        return response_data
    except Exception as e:
        logger.error("Exception occurred during claim processing", claim_id=request.claim_id, error=str(e))
        raise HTTPException(
            status_code=500,
            detail=f"An error occurred during claims agent execution: {str(e)}"
        )

@router.post("/ingest-document", response_model=DocumentIngestResponse)
async def ingest_document(
    claim_id: str = Form(..., description="The claim ID associated with this document"),
    file: UploadFile = File(..., description="Document file (PDF, DOCX, or TXT) containing clinical notes or guidelines")
):
    """
    Uploads, parses, chunks, embeds, and indexes a medical document into the Pinecone database.
    """
    logger.info("Received document upload request", filename=file.filename, claim_id=claim_id)
    
    try:
        # Read file content into memory
        file_bytes = await file.read()
        
        # Load document structures
        docs = load_document(
            file_source=file_bytes,
            original_filename=file.filename,
            claim_id=claim_id
        )
        
        # Split documents into chunks
        chunks = split_documents(
            documents=docs,
            chunk_size=settings.chunk_size,
            chunk_overlap=settings.chunk_overlap
        )
        
        # Generate embeddings and upsert into Pinecone
        upserted_count = embed_and_upsert(
            chunks=chunks,
            settings=settings
        )
        
        logger.info("Document ingestion successful", filename=file.filename, claim_id=claim_id, chunk_count=upserted_count)
        
        return DocumentIngestResponse(
            claim_id=claim_id,
            filename=file.filename,
            chunk_count=upserted_count,
            status=f"Successfully loaded and indexed {upserted_count} document chunks into vector database."
        )
    except ValueError as ve:
        logger.warning("Invalid input file", filename=file.filename, error=str(ve))
        raise HTTPException(status_code=400, detail=str(ve))
    except Exception as e:
        logger.error("Exception during document ingestion", filename=file.filename, error=str(e))
        raise HTTPException(status_code=500, detail=f"Failed to ingest document: {str(e)}")
