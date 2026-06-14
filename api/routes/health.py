from fastapi import APIRouter
from pinecone import Pinecone
from langchain_groq import ChatGroq
from confluent_kafka.admin import AdminClient
from config.settings import settings
import structlog

logger = structlog.get_logger()
router = APIRouter(prefix="/health", tags=["health"])

@router.get("")
async def health_check():
    """
    Verifies connection status for external dependencies: Pinecone, Groq, and Apache Kafka.
    """
    logger.info("Executing health check")
    
    status_details = {
        "pinecone": {"status": "unhealthy", "error": None},
        "groq": {"status": "unhealthy", "error": None},
        "kafka": {"status": "unhealthy", "error": None}
    }
    
    # 1. Check Pinecone
    try:
        pc = Pinecone(api_key=settings.pinecone_api_key.get_secret_value())
        # Triggers API request to confirm key and connectivity
        pc.list_indexes()
        status_details["pinecone"]["status"] = "healthy"
    except Exception as e:
        logger.error("Health check failed for Pinecone", error=str(e))
        status_details["pinecone"]["error"] = str(e)
        
    # 2. Check Groq
    try:
        llm = ChatGroq(
            model=settings.groq_model,
            api_key=settings.groq_api_key.get_secret_value(),
            temperature=0.0
        )
        # Verify LLM responds
        llm.invoke("say 'ok'")
        status_details["groq"]["status"] = "healthy"
    except Exception as e:
        logger.error("Health check failed for Groq", error=str(e))
        status_details["groq"]["error"] = str(e)
        
    # 3. Check Kafka
    try:
        # Connect to Kafka Admin API and attempt to list topics
        admin_client = AdminClient({
            "bootstrap.servers": settings.kafka_bootstrap_servers,
            "socket.timeout.ms": 2000
        })
        # If Kafka broker is down/unreachable, this will timeout and throw an exception
        admin_client.list_topics(timeout=2.0)
        status_details["kafka"]["status"] = "healthy"
    except Exception as e:
        logger.error("Health check failed for Kafka", error=str(e))
        status_details["kafka"]["error"] = str(e)
        
    # Determine overall status
    overall_healthy = all(svc["status"] == "healthy" for svc in status_details.values())
    overall_status = "healthy" if overall_healthy else "unhealthy"
    
    return {
        "status": overall_status,
        "services": status_details
    }
