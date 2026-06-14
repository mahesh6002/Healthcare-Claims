import pytest
from fastapi.testclient import TestClient
from unittest.mock import MagicMock, patch
from langchain_core.documents import Document

from api.main import app

client = TestClient(app)

def test_read_root():
    response = client.get("/")
    assert response.status_code == 200
    assert response.json() == {
        "app": "Healthcare Claims RAG System",
        "version": "1.0.0",
        "documentation": "/docs"
    }

@patch("api.routes.health.Pinecone")
@patch("api.routes.health.ChatGroq")
@patch("api.routes.health.AdminClient")
def test_health_endpoint_healthy(mock_admin_client, mock_chat_groq, mock_pinecone):
    # Mock Pinecone to succeed
    mock_pc = MagicMock()
    mock_pinecone.return_value = mock_pc
    mock_pc.list_indexes.return_value = []
    
    # Mock Groq to succeed
    mock_llm = MagicMock()
    mock_chat_groq.return_value = mock_llm
    mock_llm.invoke.return_value = MagicMock(content="ok")
    
    # Mock Kafka Admin to succeed
    mock_admin = MagicMock()
    mock_admin_client.return_value = mock_admin
    mock_admin.list_topics.return_value = MagicMock()
    
    response = client.get("/api/v1/health")
    assert response.status_code == 200
    
    data = response.json()
    assert data["status"] == "healthy"
    assert data["services"]["pinecone"]["status"] == "healthy"
    assert data["services"]["groq"]["status"] == "healthy"
    assert data["services"]["kafka"]["status"] == "healthy"

@patch("api.routes.health.Pinecone")
@patch("api.routes.health.ChatGroq")
@patch("api.routes.health.AdminClient")
def test_health_endpoint_unhealthy(mock_admin_client, mock_chat_groq, mock_pinecone):
    # Mock Pinecone to raise exception
    mock_pinecone.side_effect = Exception("Pinecone auth failed")
    
    # Mock Groq to succeed
    mock_llm = MagicMock()
    mock_chat_groq.return_value = mock_llm
    mock_llm.invoke.return_value = MagicMock(content="ok")
    
    # Mock Kafka Admin to raise exception
    mock_admin_client.side_effect = Exception("Broker down")
    
    response = client.get("/api/v1/health")
    assert response.status_code == 200
    
    data = response.json()
    assert data["status"] == "unhealthy"
    assert data["services"]["pinecone"]["status"] == "unhealthy"
    assert "Pinecone auth failed" in data["services"]["pinecone"]["error"]
    assert data["services"]["groq"]["status"] == "healthy"
    assert data["services"]["kafka"]["status"] == "unhealthy"
    assert "Broker down" in data["services"]["kafka"]["error"]

@patch("api.routes.claims.agent_graph")
def test_process_claim_endpoint(mock_agent_graph):
    # Mock LangGraph return state
    mock_agent_graph.invoke.return_value = {
        "claim_id": "CLM-T01",
        "icd10_suggestions": [
            {"code": "J20.9", "description": "Acute bronchitis", "justification": "cough and bronchitis"}
        ],
        "confidence_score": 0.92,
        "human_review_required": False,
        "errors": [],
        "iteration_count": 1,
        "rationales": "Explicit diagnosis"
    }
    
    payload = {
        "claim_id": "CLM-T01",
        "claim_text": "Patient has acute cough and bronchitis."
    }
    
    response = client.post("/api/v1/claims/process", json=payload)
    assert response.status_code == 200
    
    data = response.json()
    assert data["claim_id"] == "CLM-T01"
    assert len(data["icd10_suggestions"]) == 1
    assert data["icd10_suggestions"][0]["code"] == "J20.9"
    assert data["confidence_score"] == 0.92
    assert data["human_review_required"] is False
    assert not data["errors"]

@patch("api.routes.claims.embed_and_upsert")
@patch("api.routes.claims.split_documents")
@patch("api.routes.claims.load_document")
def test_ingest_document_endpoint(mock_load, mock_split, mock_embed):
    # Mock ingestion pipeline steps
    mock_load.return_value = [Document(page_content="raw content")]
    mock_split.return_value = [Document(page_content="chunk content", metadata={"chunk_index": 0})]
    mock_embed.return_value = 1
    
    # Form data files upload
    files = {"file": ("test_claim.txt", b"raw test content bytes", "text/plain")}
    data = {"claim_id": "CLM-T02"}
    
    response = client.post("/api/v1/claims/ingest-document", data=data, files=files)
    assert response.status_code == 200
    
    res_data = response.json()
    assert res_data["claim_id"] == "CLM-T02"
    assert res_data["filename"] == "test_claim.txt"
    assert res_data["chunk_count"] == 1
    assert "Successfully loaded" in res_data["status"]
    
    mock_load.assert_called_once()
    mock_split.assert_called_once()
    mock_embed.assert_called_once()
