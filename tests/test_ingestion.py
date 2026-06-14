import os
import pytest
from unittest.mock import MagicMock, patch
import docx
from langchain_core.documents import Document

from ingestion.document_loader import load_document
from ingestion.chunker import split_documents
from ingestion.embedder import embed_and_upsert

@pytest.fixture
def sample_claim_txt(tmp_path):
    p = tmp_path / "test_claim.txt"
    p.write_text("Patient John Doe has acute bronchitis.", encoding="utf-8")
    return str(p)

@pytest.fixture
def sample_claim_docx(tmp_path):
    p = tmp_path / "test_claim.docx"
    doc = docx.Document()
    doc.add_paragraph("Patient John Doe has acute bronchitis in docx format.")
    doc.save(str(p))
    return str(p)

def test_load_document_txt(sample_claim_txt):
    docs = load_document(sample_claim_txt, "test_claim.txt", "CLM-001")
    assert len(docs) == 1
    assert "acute bronchitis" in docs[0].page_content
    assert docs[0].metadata["source"] == "test_claim.txt"
    assert docs[0].metadata["file_type"] == "txt"
    assert docs[0].metadata["claim_id"] == "CLM-001"
    assert "ingested_at" in docs[0].metadata

def test_load_document_docx(sample_claim_docx):
    docs = load_document(sample_claim_docx, "test_claim.docx", "CLM-002")
    assert len(docs) == 1
    assert "acute bronchitis in docx format" in docs[0].page_content
    assert docs[0].metadata["source"] == "test_claim.docx"
    assert docs[0].metadata["file_type"] == "docx"
    assert docs[0].metadata["claim_id"] == "CLM-002"

@patch("ingestion.document_loader.PyPDFLoader")
def test_load_document_pdf(mock_pdf_loader):
    mock_instance = MagicMock()
    mock_instance.load.return_value = [Document(page_content="Patient John Doe has acute bronchitis in pdf format.")]
    mock_pdf_loader.return_value = mock_instance
    
    docs = load_document("fake_path.pdf", "fake_path.pdf", "CLM-003")
    assert len(docs) == 1
    assert "pdf format" in docs[0].page_content
    assert docs[0].metadata["source"] == "fake_path.pdf"
    assert docs[0].metadata["file_type"] == "pdf"
    assert docs[0].metadata["claim_id"] == "CLM-003"
    mock_pdf_loader.assert_called_once_with("fake_path.pdf")

def test_load_document_bytes():
    # Test loading text file from bytes
    docs = load_document(b"Bytes claim content for test", "test_claim.txt", "CLM-004")
    assert len(docs) == 1
    assert docs[0].page_content == "Bytes claim content for test"
    assert docs[0].metadata["source"] == "test_claim.txt"
    assert docs[0].metadata["file_type"] == "txt"
    assert docs[0].metadata["claim_id"] == "CLM-004"

def test_load_document_invalid_extension():
    with pytest.raises(ValueError, match="Unsupported file type"):
        load_document("claim.png", "claim.png", "CLM-005")

def test_split_documents():
    doc = Document(
        page_content="Line 1 of claim note. Line 2 of claim note. Line 3 of claim note. Line 4 of claim note.",
        metadata={"claim_id": "CLM-006", "source": "test.txt", "file_type": "txt", "ingested_at": "now"}
    )
    # Using small chunk_size to force splitting
    chunks = split_documents([doc], chunk_size=5, chunk_overlap=1)
    assert len(chunks) > 1
    for i, chunk in enumerate(chunks):
        assert chunk.metadata["claim_id"] == "CLM-006"
        assert chunk.metadata["chunk_index"] == i
        assert chunk.metadata["chunk_total"] == len(chunks)

@patch("ingestion.embedder.HuggingFaceEmbeddings")
@patch("ingestion.embedder.Pinecone")
def test_embed_and_upsert(mock_pinecone, mock_embeddings):
    # Mock Pinecone Index and Instance
    mock_pc_instance = MagicMock()
    mock_pinecone.return_value = mock_pc_instance
    mock_index = MagicMock()
    mock_pc_instance.Index.return_value = mock_index
    mock_pc_instance.list_indexes.return_value = [MagicMock(name="healthcare-claims")]
    
    # Mock HuggingFace Embeddings
    mock_emb_instance = MagicMock()
    mock_emb_instance.embed_documents.return_value = [[0.1] * 384]
    mock_embeddings.return_value = mock_emb_instance
    
    # Setup test chunks
    doc = Document(
        page_content="Acute bronchitis diagnosed.",
        metadata={"claim_id": "CLM-007", "source": "test.txt", "file_type": "txt", "ingested_at": "now", "chunk_index": 0, "chunk_total": 1}
    )
    
    # Mock settings
    settings = MagicMock()
    settings.pinecone_api_key.get_secret_value.return_value = "fake_pinecone_key"
    settings.pinecone_index_name = "healthcare-claims"
    settings.pinecone_dimension = 384
    settings.pinecone_environment = "us-east-1-aws"
    
    count = embed_and_upsert([doc], settings)
    assert count == 1
    mock_index.upsert.assert_called_once()
