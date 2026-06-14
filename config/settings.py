from pydantic_settings import BaseSettings
from pydantic import SecretStr, ConfigDict
from typing import Optional

class Settings(BaseSettings):
    model_config = ConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore"
    )

    # Groq
    groq_api_key: SecretStr
    groq_model: str = "llama-3.3-70b-versatile"

    # Pinecone
    pinecone_api_key: SecretStr
    pinecone_environment: str
    pinecone_index_name: str
    pinecone_dimension: int = 384  # For HuggingFace all-MiniLM-L6-v2

    # Kafka
    kafka_bootstrap_servers: str
    kafka_input_topic: str = "claims-raw"
    kafka_output_topic: str = "claims-coded"
    kafka_username: Optional[str] = None
    kafka_password: Optional[SecretStr] = None

    # LangSmith (Optional)
    langchain_api_key: Optional[SecretStr] = None
    langchain_project: str = "healthcare-rag"
    langchain_tracing_v2: str = "true"

    # App Config
    api_port: int = 8000
    retrieval_top_k: int = 5
    chunk_size: int = 500
    chunk_overlap: int = 50
    log_level: str = "INFO"

# Global settings instance
settings = Settings()


