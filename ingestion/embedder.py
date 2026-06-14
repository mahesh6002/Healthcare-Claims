from typing import List
from langchain_core.documents import Document
from langchain_huggingface import HuggingFaceEmbeddings
from pinecone import Pinecone, ServerlessSpec
from tenacity import retry, stop_after_attempt, wait_exponential
import structlog

logger = structlog.get_logger()

def init_pinecone_index(settings):
    """
    Initializes a Pinecone index if it does not already exist.
    """
    pc = Pinecone(api_key=settings.pinecone_api_key.get_secret_value())
    index_name = settings.pinecone_index_name
    
    try:
        active_indexes = pc.list_indexes()
        index_names = [idx.name for idx in active_indexes]
    except Exception as e:
        logger.error("Failed to list Pinecone indexes", error=str(e))
        raise e

    if index_name not in index_names:
        logger.info("Pinecone index does not exist, creating it dynamically", index_name=index_name)
        try:
            # Parse environment: e.g. "us-east-1-aws" → region="us-east-1", cloud="aws"
            # or "us-east-1" → region="us-east-1", cloud="aws" (default)
            env = settings.pinecone_environment or "us-east-1"
            if env.endswith("-aws"):
                region = env[:-4]  # strip "-aws"
                cloud = "aws"
            elif env.endswith("-gcp"):
                region = env[:-4]  # strip "-gcp"
                cloud = "gcp"
            elif env.endswith("-azure"):
                region = env[:-6]  # strip "-azure"
                cloud = "azure"
            else:
                region = env
                cloud = "aws"

            pc.create_index(
                name=index_name,
                dimension=settings.pinecone_dimension,
                metric="cosine",
                spec=ServerlessSpec(
                    cloud=cloud,
                    region=region
                )
            )
            logger.info("Pinecone index created successfully", index_name=index_name)
        except Exception as e:
            logger.error("Failed to create Pinecone index", index_name=index_name, error=str(e))
            raise e
    else:
        logger.info("Pinecone index already exists", index_name=index_name)

@retry(
    stop=stop_after_attempt(3),
    wait=wait_exponential(multiplier=1, min=2, max=10),
    reraise=True
)
def upsert_batch(index, batch):
    """
    Upserts a batch of vectors to Pinecone, wrapped in tenacity retry logic.
    """
    logger.debug("Executing Pinecone batch upsert", batch_size=len(batch))
    index.upsert(vectors=batch)

def embed_and_upsert(chunks: List[Document], settings) -> int:
    """
    Accepts a list of chunked Documents, generates HuggingFace embeddings,
    and batch-upserts them to Pinecone with metadata.
    """
    if not chunks:
        logger.warning("No chunks provided to embed and upsert")
        return 0

    logger.info("Starting embedding generation and upsertion", chunk_count=len(chunks))
    
    # Initialize HuggingFace embeddings model
    embeddings = HuggingFaceEmbeddings(model_name="sentence-transformers/all-MiniLM-L6-v2")
    
    # Initialize Pinecone and ensure index exists
    pc = Pinecone(api_key=settings.pinecone_api_key.get_secret_value())
    init_pinecone_index(settings)
    index = pc.Index(settings.pinecone_index_name)
    
    total_upserted = 0
    batch_size = 100
    
    for i in range(0, len(chunks), batch_size):
        batch_chunks = chunks[i : i + batch_size]
        texts = [chunk.page_content for chunk in batch_chunks]
        
        try:
            logger.info("Generating embeddings for batch", start_index=i, batch_length=len(batch_chunks))
            vectors = embeddings.embed_documents(texts)
        except Exception as e:
            logger.error("Failed to generate HuggingFace embeddings", error=str(e))
            raise e
        
        upsert_data = []
        for idx, chunk in enumerate(batch_chunks):
            claim_id = chunk.metadata.get("claim_id", "unknown")
            chunk_idx = chunk.metadata.get("chunk_index", 0)
            record_id = f"{claim_id}_chunk_{chunk_idx}"
            
            metadata = {
                "claim_id": claim_id,
                "source": chunk.metadata.get("source", ""),
                "chunk_index": int(chunk_idx),
                "chunk_total": int(chunk.metadata.get("chunk_total", 1)),
                "file_type": chunk.metadata.get("file_type", ""),
                "ingested_at": chunk.metadata.get("ingested_at", ""),
                "text": chunk.page_content
            }
            
            upsert_data.append({
                "id": record_id,
                "values": vectors[idx],
                "metadata": metadata
            })
            
        try:
            logger.info("Upserting vectors to Pinecone", record_count=len(upsert_data))
            upsert_batch(index, upsert_data)
            total_upserted += len(upsert_data)
        except Exception as e:
            logger.error("Failed to upsert vectors to Pinecone", error=str(e))
            raise e
            
    logger.info("Embed and upsert operations complete", total_upserted=total_upserted)
    return total_upserted
