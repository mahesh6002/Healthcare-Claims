"""
Kafka consumer worker for the ingestion pipeline.
Listens on the 'claims-raw' topic and processes incoming medical documents
by loading, chunking, embedding, and upserting them into Pinecone.

Usage:
    python -m ingestion.kafka_consumer
"""
import base64
from kafka.consumer import KafkaConsumerBase
from ingestion.document_loader import load_document
from ingestion.chunker import split_documents
from ingestion.embedder import embed_and_upsert
from config.settings import settings
import structlog

logger = structlog.get_logger()

class ClaimIngestionConsumer(KafkaConsumerBase):
    """
    Kafka consumer that handles raw medical claim document ingestion.
    
    Expected message payload format:
    {
        "claim_id": "CLM-001",
        "filename": "claim_notes.pdf",
        "file_content_base64": "<base64-encoded file bytes>"
    }
    """
    
    def process_message(self, key: str, payload: dict):
        claim_id = payload.get("claim_id", key)
        filename = payload.get("filename", "unknown.txt")
        file_content_b64 = payload.get("file_content_base64", "")
        
        if not file_content_b64:
            logger.error("Empty file content in Kafka message", claim_id=claim_id)
            return
        
        logger.info("Ingesting document from Kafka message", claim_id=claim_id, filename=filename)
        
        try:
            # Decode base64 file content to bytes
            file_bytes = base64.b64decode(file_content_b64)
            
            # Load document
            docs = load_document(
                file_source=file_bytes,
                original_filename=filename,
                claim_id=claim_id
            )
            
            # Split into chunks
            chunks = split_documents(
                documents=docs,
                chunk_size=settings.chunk_size,
                chunk_overlap=settings.chunk_overlap
            )
            
            # Embed and upsert to Pinecone
            upserted_count = embed_and_upsert(
                chunks=chunks,
                settings=settings
            )
            
            logger.info(
                "Kafka ingestion complete",
                claim_id=claim_id,
                filename=filename,
                chunks_upserted=upserted_count
            )
            
        except Exception as e:
            logger.error("Failed to ingest document from Kafka", claim_id=claim_id, filename=filename, error=str(e))
            raise e

def main():
    consumer = ClaimIngestionConsumer(
        topic=settings.kafka_input_topic,
        group_id="healthcare-ingestion-group"
    )
    consumer.run()

if __name__ == "__main__":
    main()
