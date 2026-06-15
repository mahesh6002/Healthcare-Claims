# Healthcare-Claims Backend

Healthcare-Claims Backend — ICD-10 coding pipeline.

Healthcare-Claims reads medical claim documents and suggests ICD-10 diagnosis codes. It retrieves relevant context from a vector store before passing notes to an LLM, which reduces hallucination on medical terminology. The retrieval and coding workflow is managed by a multi-step agentic graph with automated validation and confidence scoring.

## Architecture

**Ingestion**
PDF / DOCX / TXT
↓
Kafka (claims-raw)
↓
Ingestion Worker
(load → chunk → embed)
↓
Pinecone Index

**Query Processing**
POST /claims/process
↓
LangGraph Agent
├── retrieve_node     → Pinecone similarity search
├── generate_node     → Groq Llama 3.3-70B
└── confidence_check
    ├── ≥ 0.80  → return suggestions
    ├── < 0.80  → retry (max 2x)
    └── failed  → flag for human review
↓
Kafka (claims-coded)

## Tech Stack

| Category | Technology |
|---|---|
| Language | Python 3.11+ |
| Agent Orchestration | LangGraph 1.2.0, LangChain 1.3.1 |
| LLM Inference | Groq API (llama-3.3-70b-versatile) |
| Vector Database | Pinecone Database (pinecone-client >=5.0.0) |
| Text Embeddings | HuggingFace (sentence-transformers/all-MiniLM-L6-v2) |
| Message Broker | Apache Kafka (confluent-kafka >=2.8.0) |
| API Framework | FastAPI >=0.112.0, Pydantic >=2.8.2 |
| Testing & Logging | Pytest 8.3.2, Structlog >=24.4.0 |

## Project Structure
healthcare-claims-rag/
├── agent/          # LangGraph state machine and routing nodes
├── api/            # FastAPI routes, endpoints, and schemas
├── config/         # Pydantic settings loaded from environment
├── ingestion/      # Document loading, chunking, and embedding
├── kafka/          # Kafka producer, consumer, and DLQ routing
├── prompts/        # System prompt and message templates
├── retrieval/      # Pinecone vector search wrapper
├── scripts/        # Admin scripts for data ingestion
├── tests/          # Unit, integration, and accuracy evaluation
├── utils/          # Structured JSON logging setup
├── .env.example    # Environment variable reference
├── requirements.txt
└── README.md

## Getting Started

### Prerequisites

- Python 3.11+
- Apache Kafka broker (local docker instance or Confluent Cloud)
- Pinecone index and API key
- Groq API credentials

### Installation

1. Clone the repository and navigate to the project directory:
   ```bash
   git clone <repository_url>
   cd healthcare-claims-rag
   ```

2. Install dependencies:
   ```bash
   pip install -r requirements.txt
   ```

3. Setup environment variables by copying the example file:
   ```bash
   cp .env.example .env
   ```

4. Configure connection parameters in `.env` (refer to the Configuration section).

### Running the Server

Start the FastAPI application with Uvicorn:
```bash
uvicorn api.main:app --host 127.0.0.1 --port 8000
```

### Running Tests

Run the test suite using pytest:
```bash
pytest
```

## API Reference

### GET /api/v1/health

Verifies connection status for external dependencies: Pinecone, Groq, and Apache Kafka.

#### Example Response
```json
{
  "status": "healthy",
  "services": {
    "pinecone": { "status": "healthy", "error": null },
    "groq": { "status": "healthy", "error": null },
    "kafka": { "status": "healthy", "error": null }
  }
}
```

### POST /api/v1/claims/process

Runs the LangGraph agent workflow on a clinical narrative to recommend ICD-10-CM codes.

#### Example Request
```json
{
  "claim_id": "CLAIM-1002",
  "claim_text": "Provider specialty: Cardiology. Place of service: Office. Primary diagnosis: Diverticulosis. Secondary diagnoses: J45.41."
}
```

#### Example Response
```json
{
  "claim_id": "CLAIM-1002",
  "icd10_suggestions": [
    {
      "code": "K57.30",
      "description": "Diverticulosis of intestine, unspecified site, without perforation or abscess"
    }
  ],
  "confidence_score": 0.85,
  "human_review_required": false,
  "errors": []
}
```

### POST /api/v1/claims/ingest-document

Uploads, parses, chunks, and indexes a medical document into the Pinecone database.

#### Example Request (Multipart Form)
- `claim_id`: "CLAIM-1002"
- `file`: (binary file upload, e.g., `clinical_guidelines.txt`)

#### Example Response
```json
{
  "claim_id": "CLAIM-1002",
  "filename": "clinical_guidelines.txt",
  "chunk_count": 8,
  "status": "Successfully loaded and indexed 8 document chunks into vector database."
}
```

## Accuracy & Evaluation

To verify prediction accuracy, a validation harness evaluates the agentic pipeline against labeled datasets.

- **Dataset**: DenialIQ 120K claims (Kaggle)
- **Test Set**: 50 claims (labeled)
- **Results**:

| Metric | Accuracy |
|---|---|
| Exact Match (Code level) | 74% |
| Category Match (Chapter/Three-character level) | 92% |

The category match metric aligns with how ICD-10 accuracy is measured in real medical coding audits — correct identification of the diagnosis category (first 3 characters) is the primary benchmark.

To run the accuracy evaluation against the test set:
```bash
python -m tests.evaluation.evaluate_accuracy --dataset tests/evaluation/labeled_claims.csv
```

## Configuration

The system uses the following environment variables:

| Variable | Description | Required |
|---|---|---|
| `GROQ_API_KEY` | API key for Groq Cloud inference | Yes |
| `GROQ_MODEL` | LLM model identifier (e.g., `llama-3.3-70b-versatile`) | Yes |
| `PINECONE_API_KEY` | API key for Pinecone vector database | Yes |
| `PINECONE_ENVIRONMENT` | Pinecone deployment region/environment | Yes |
| `PINECONE_INDEX_NAME` | Vector database index identifier | Yes |
| `PINECONE_DIMENSION` | Dimensionality of vectors (default: `384`) | Yes |
| `KAFKA_BOOTSTRAP_SERVERS` | Connection string for Kafka brokers | Yes |
| `KAFKA_INPUT_TOPIC` | Kafka topic for raw claims consumption | Yes |
| `KAFKA_OUTPUT_TOPIC` | Kafka topic for writing coded recommendations | Yes |
| `KAFKA_USERNAME` | SASL authentication username | No |
| `KAFKA_PASSWORD` | SASL authentication password | No |
| `LANGCHAIN_API_KEY` | API key for LangSmith tracing | No |
| `LANGCHAIN_PROJECT` | LangSmith project tracking identifier | No |
| `LANGCHAIN_TRACING_V2` | Enable tracing toggle (`true`/`false`) | No |
| `API_PORT` | Port for the FastAPI web server (default: `8000`) | No |
| `RETRIEVAL_TOP_K` | Number of context chunks to retrieve | No |
| `CHUNK_SIZE` | Size of chunks for document parser | No |
| `CHUNK_OVERLAP` | Overlap size for document chunker | No |
| `LOG_LEVEL` | Application logging granularity (default: `INFO`) | No |

## Development

### Running Unit and Integration Tests
```bash
pytest
```

### Running Accuracy Evaluation
```bash
python -m tests.evaluation.evaluate_accuracy --dataset tests/evaluation/labeled_claims.csv
```

### Ingesting Medical Reference Guidelines
```bash
python scripts/ingest_medical_guidelines.py
```

## License

MIT License
