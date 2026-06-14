"""
Integration test for the full Healthcare Claims RAG pipeline.
Tests the end-to-end flow: document loading → chunking → embedding → retrieval → agent graph → API response.
All external services (Pinecone, Groq, Kafka) are mocked.
"""
import pytest
from unittest.mock import MagicMock, patch
from fastapi.testclient import TestClient
from langchain_core.documents import Document
from langchain_core.messages import AIMessage

from api.main import app
from ingestion.document_loader import load_document
from ingestion.chunker import split_documents
from agent.graph import create_agent_graph

client = TestClient(app)

# ---------------------------------------------------------------------------
# Unit-level integration: Ingestion → Chunking → Embedding pipeline
# ---------------------------------------------------------------------------

@patch("ingestion.embedder.HuggingFaceEmbeddings")
@patch("ingestion.embedder.Pinecone")
def test_ingestion_pipeline_end_to_end(mock_pinecone, mock_embeddings, tmp_path):
    """
    Verifies that a raw TXT file can be loaded, chunked, and upserted into Pinecone.
    """
    from ingestion.embedder import embed_and_upsert

    # Create a realistic sample claim file
    claim_file = tmp_path / "sample_claim.txt"
    claim_file.write_text(
        "Patient: Jane Smith, DOB: 03/15/1978. "
        "Chief Complaint: Persistent cough lasting 3 weeks with low-grade fever. "
        "Assessment: Acute bronchitis with secondary bacterial infection suspected. "
        "Plan: Prescribed amoxicillin 500mg TID for 10 days, albuterol inhaler PRN.",
        encoding="utf-8"
    )

    # Step 1: Load document
    docs = load_document(str(claim_file), "sample_claim.txt", "CLM-INT-001")
    assert len(docs) >= 1
    assert "Jane Smith" in docs[0].page_content
    assert docs[0].metadata["claim_id"] == "CLM-INT-001"

    # Step 2: Chunk documents
    chunks = split_documents(docs, chunk_size=100, chunk_overlap=20)
    assert len(chunks) >= 1
    for i, chunk in enumerate(chunks):
        assert chunk.metadata["chunk_index"] == i
        assert chunk.metadata["claim_id"] == "CLM-INT-001"

    # Step 3: Embed and upsert (mocked)
    mock_pc_instance = MagicMock()
    mock_pinecone.return_value = mock_pc_instance
    mock_index = MagicMock()
    mock_pc_instance.Index.return_value = mock_index
    mock_pc_instance.list_indexes.return_value = [MagicMock(name="healthcare-claims")]

    mock_emb_instance = MagicMock()
    mock_emb_instance.embed_documents.return_value = [[0.1] * 384] * len(chunks)
    mock_embeddings.return_value = mock_emb_instance

    mock_settings = MagicMock()
    mock_settings.pinecone_api_key.get_secret_value.return_value = "fake_key"
    mock_settings.pinecone_index_name = "healthcare-claims"
    mock_settings.pinecone_dimension = 384
    mock_settings.pinecone_environment = "us-east-1-aws"

    count = embed_and_upsert(chunks, mock_settings)
    assert count == len(chunks)
    assert mock_index.upsert.called

# ---------------------------------------------------------------------------
# Unit-level integration: Agent graph retrieval → generation → routing
# ---------------------------------------------------------------------------

@patch("agent.nodes.ChatGroq")
@patch("agent.nodes.retrieve_context")
def test_agent_graph_with_low_confidence_retry(mock_retrieve, mock_chat_groq):
    """
    Verifies that the agent retries retrieval when confidence is below 0.80,
    and terminates with flag_review after max iterations.
    """
    mock_retrieve.return_value = [
        Document(page_content="Guideline: J20.9 applies to acute bronchitis.", metadata={"source": "guidelines.txt"})
    ]

    call_count = {"n": 0}

    def llm_side_effect(messages):
        call_count["n"] += 1
        if call_count["n"] == 1:
            # First call returns low confidence
            return AIMessage(content='{"icd10_suggestions": [{"code": "J20.9", "description": "Acute bronchitis", "justification": "cough noted"}], "confidence_score": 0.55, "rationales": "Weak evidence", "refined_query": "acute bronchitis coding guidelines specificity"}')
        else:
            # Second call still low confidence → should trigger flag_review
            return AIMessage(content='{"icd10_suggestions": [{"code": "J20.9", "description": "Acute bronchitis", "justification": "cough noted"}], "confidence_score": 0.65, "rationales": "Still insufficient", "refined_query": ""}')

    mock_llm = MagicMock()
    mock_chat_groq.return_value = mock_llm
    mock_llm.invoke.side_effect = llm_side_effect

    graph = create_agent_graph()

    initial_state = {
        "claim_id": "CLM-RETRY",
        "claim_text": "Patient coughs frequently.",
        "retrieved_docs": [],
        "icd10_suggestions": [],
        "confidence_score": 0.0,
        "human_review_required": False,
        "errors": [],
        "iteration_count": 0,
        "refined_query": None,
        "rationales": None
    }

    config = {"configurable": {"thread_id": "integration-retry"}}
    final_state = graph.invoke(initial_state, config)

    # Should have iterated twice and then flagged for review
    assert final_state["iteration_count"] == 2
    assert final_state["human_review_required"] is True
    assert final_state["confidence_score"] < 0.80

# ---------------------------------------------------------------------------
# API-level integration: POST /api/v1/claims/process
# ---------------------------------------------------------------------------

@patch("api.routes.claims.agent_graph")
def test_api_process_claim_full_flow(mock_agent_graph):
    """
    Verifies the full API layer: request → agent invocation → structured JSON response.
    """
    mock_agent_graph.invoke.return_value = {
        "claim_id": "CLM-API-INT",
        "icd10_suggestions": [
            {"code": "J20.9", "description": "Acute bronchitis, unspecified", "justification": "Clinical notes mention bronchitis"},
            {"code": "R05.9", "description": "Cough, unspecified", "justification": "Patient reports persistent cough"}
        ],
        "confidence_score": 0.88,
        "human_review_required": False,
        "errors": [],
        "iteration_count": 1,
        "rationales": "Both codes are well supported by clinical evidence."
    }

    response = client.post("/api/v1/claims/process", json={
        "claim_id": "CLM-API-INT",
        "claim_text": "Patient has a persistent cough and diagnosed with acute bronchitis."
    })

    assert response.status_code == 200
    data = response.json()
    assert data["claim_id"] == "CLM-API-INT"
    assert len(data["icd10_suggestions"]) == 2
    assert data["icd10_suggestions"][0]["code"] == "J20.9"
    assert data["icd10_suggestions"][1]["code"] == "R05.9"
    assert data["confidence_score"] == 0.88
    assert data["human_review_required"] is False
    assert data["rationales"] == "Both codes are well supported by clinical evidence."

# ---------------------------------------------------------------------------
# API-level integration: POST /api/v1/claims/ingest-document
# ---------------------------------------------------------------------------

@patch("api.routes.claims.embed_and_upsert")
@patch("api.routes.claims.split_documents")
@patch("api.routes.claims.load_document")
def test_api_ingest_document_full_flow(mock_load, mock_split, mock_embed):
    """
    Verifies the full document upload API: file upload → load → chunk → embed → response.
    """
    mock_load.return_value = [Document(page_content="Clinical notes content")]
    mock_split.return_value = [
        Document(page_content="chunk 1", metadata={"chunk_index": 0}),
        Document(page_content="chunk 2", metadata={"chunk_index": 1})
    ]
    mock_embed.return_value = 2

    files = {"file": ("patient_notes.txt", b"Clinical notes content for ingestion test", "text/plain")}
    data = {"claim_id": "CLM-INGEST-INT"}

    response = client.post("/api/v1/claims/ingest-document", data=data, files=files)

    assert response.status_code == 200
    res_data = response.json()
    assert res_data["claim_id"] == "CLM-INGEST-INT"
    assert res_data["filename"] == "patient_notes.txt"
    assert res_data["chunk_count"] == 2
    assert "Successfully loaded" in res_data["status"]

# ---------------------------------------------------------------------------
# Consumer DLQ integration test
# ---------------------------------------------------------------------------

@patch("kafka.consumer.ConfluentConsumer")
@patch("kafka.producer.publish_message")
def test_consumer_dlq_on_failure(mock_publish, mock_confluent_consumer):
    """
    Verifies that if processing a message throws an exception, the consumer
    routes it to the DLQ and commits the offset.
    """
    from kafka.consumer import KafkaConsumerBase

    mock_consumer_inst = MagicMock()
    mock_confluent_consumer.return_value = mock_consumer_inst

    class DummyConsumer(KafkaConsumerBase):
        def process_message(self, key: str, payload: dict):
            raise ValueError("Processing failure mock error")

    # Instantiate consumer
    consumer = DummyConsumer(topic="test-topic", group_id="test-group")

    # Set up mock message
    mock_msg = MagicMock()
    mock_msg.error.return_value = None
    mock_msg.key.return_value = b"test-key"
    # JSON envelope
    envelope = {
        "key": "test-key",
        "payload": {"data": "dummy"}
    }
    import json
    mock_msg.value.return_value = json.dumps(envelope).encode("utf-8")

    # Mock the poll loop to return one message and then stop
    call_count = {"poll": 0}
    def dummy_poll(timeout):
        if call_count["poll"] == 0:
            call_count["poll"] += 1
            return mock_msg
        else:
            consumer.running = False
            return None

    mock_consumer_inst.poll.side_effect = dummy_poll

    # Run the consumer loop
    consumer.run()

    # Assert publish_message was called to send to test-topic-dlq
    assert mock_publish.called
    published_args = mock_publish.call_args[1]
    assert published_args["topic"] == "test-topic-dlq"
    assert published_args["key"] == "test-key"
    assert "Processing failure mock error" in published_args["payload"]["error"]

    # Assert the partition offset was committed to progress the consumer
    assert mock_consumer_inst.commit.called

