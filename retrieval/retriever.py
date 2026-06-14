from typing import List, Dict, Any, Optional
from langchain_core.documents import Document
from langchain_huggingface import HuggingFaceEmbeddings
from pinecone import Pinecone
import structlog

logger = structlog.get_logger()

def retrieve_context(
    query: str,
    settings,
    top_k: int = 5,
    filter_metadata: Optional[Dict[str, Any]] = None
) -> List[Document]:
    """
    Embeds the input query and retrieves the top-k most similar document chunks
    from the Pinecone vector index.
    
    Args:
        query: The user query or clinical text to search.
        settings: System configuration settings containing API keys and index name.
        top_k: The number of relevant documents to retrieve.
        filter_metadata: An optional dictionary for Pinecone metadata filtering (e.g. {"claim_id": "CLM-001"}).
        
    Returns:
        A list of LangChain Document objects.
    """
    logger.info("Starting context retrieval", query=query, top_k=top_k, filter=filter_metadata)
    
    try:
        # Initialize HuggingFace embeddings
        embeddings = HuggingFaceEmbeddings(model_name="sentence-transformers/all-MiniLM-L6-v2")
        
        # Generate query embedding
        logger.debug("Generating query embedding")
        query_vector = embeddings.embed_query(query)
    except Exception as e:
        logger.error("Failed to generate query embedding", error=str(e))
        raise e
        
    try:
        # Initialize Pinecone and connect to index
        pc = Pinecone(api_key=settings.pinecone_api_key.get_secret_value())
        index = pc.Index(settings.pinecone_index_name)

        # Build filter: only filter by claim_id if it exists and is not empty
        # For ICD-10 guidelines (reference data), we don't filter to get guideline matches
        final_filter = filter_metadata if filter_metadata and filter_metadata.get("claim_id") else None

        logger.debug("Executing Pinecone query", index_name=settings.pinecone_index_name, filter=final_filter)
        response = index.query(
            vector=query_vector,
            top_k=top_k,
            filter=final_filter,
            include_metadata=True
        )
    except Exception as e:
        logger.error("Failed to retrieve context from Pinecone", error=str(e))
        raise e
        
    retrieved_docs = []
    matches = response.get("matches", [])
    logger.info("Context retrieval query complete", match_count=len(matches))
    
    for match in matches:
        metadata = match.get("metadata", {})
        # Support both "text" and "content" field names for backward compatibility
        text = metadata.pop("text", metadata.pop("content", ""))
        doc = Document(
            page_content=text,
            metadata=metadata
        )
        retrieved_docs.append(doc)
        
    return retrieved_docs
