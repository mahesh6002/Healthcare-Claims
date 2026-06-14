import pytest
from unittest.mock import MagicMock, patch
from langchain_core.documents import Document
from retrieval.retriever import retrieve_context

@patch("retrieval.retriever.HuggingFaceEmbeddings")
@patch("retrieval.retriever.Pinecone")
def test_retrieve_context(mock_pinecone, mock_embeddings):
    # Mock Pinecone Index and Instance
    mock_pc_instance = MagicMock()
    mock_pinecone.return_value = mock_pc_instance
    mock_index = MagicMock()
    mock_pc_instance.Index.return_value = mock_index
    
    # Mock query search results from Pinecone
    mock_index.query.return_value = {
        "matches": [
            {
                "id": "CLM-001_chunk_0",
                "score": 0.92,
                "metadata": {
                    "claim_id": "CLM-001",
                    "source": "claim1.txt",
                    "chunk_index": 0,
                    "text": "Clinical Notes: Patient was diagnosed with acute bronchitis."
                }
            },
            {
                "id": "CLM-001_chunk_1",
                "score": 0.85,
                "metadata": {
                    "claim_id": "CLM-001",
                    "source": "claim1.txt",
                    "chunk_index": 1,
                    "text": "Prescribed albuterol inhaler."
                }
            }
        ]
    }
    
    # Mock HuggingFace Embeddings
    mock_emb_instance = MagicMock()
    mock_emb_instance.embed_query.return_value = [0.1] * 384
    mock_embeddings.return_value = mock_emb_instance
    
    # Mock settings
    settings = MagicMock()
    settings.pinecone_api_key.get_secret_value.return_value = "fake_pinecone_key"
    settings.pinecone_index_name = "healthcare-claims"
    
    # Run the retriever
    docs = retrieve_context("bronchitis treatment", settings, top_k=2)
    
    # Assertions
    assert len(docs) == 2
    assert docs[0].page_content == "Clinical Notes: Patient was diagnosed with acute bronchitis."
    assert docs[0].metadata["claim_id"] == "CLM-001"
    assert docs[0].metadata["source"] == "claim1.txt"
    assert docs[0].metadata["chunk_index"] == 0
    
    assert docs[1].page_content == "Prescribed albuterol inhaler."
    assert docs[1].metadata["claim_id"] == "CLM-001"
    
    # Verify mock interactions
    mock_emb_instance.embed_query.assert_called_once_with("bronchitis treatment")
    mock_index.query.assert_called_once_with(
        vector=[0.1] * 384,
        top_k=2,
        filter=None,
        include_metadata=True
    )

@patch("retrieval.retriever.HuggingFaceEmbeddings")
@patch("retrieval.retriever.Pinecone")
def test_retrieve_context_with_filter(mock_pinecone, mock_embeddings):
    # Mock Pinecone Index and Instance
    mock_pc_instance = MagicMock()
    mock_pinecone.return_value = mock_pc_instance
    mock_index = MagicMock()
    mock_pc_instance.Index.return_value = mock_index
    
    mock_index.query.return_value = {"matches": []}
    
    # Mock HuggingFace Embeddings
    mock_emb_instance = MagicMock()
    mock_emb_instance.embed_query.return_value = [0.1] * 384
    mock_embeddings.return_value = mock_emb_instance
    
    # Mock settings
    settings = MagicMock()
    settings.pinecone_api_key.get_secret_value.return_value = "fake_pinecone_key"
    settings.pinecone_index_name = "healthcare-claims"
    
    # Run retriever with claim_id filter
    filter_metadata = {"claim_id": "CLM-001"}
    docs = retrieve_context("cough", settings, top_k=2, filter_metadata=filter_metadata)
    
    # Assert that mock_index was called with the filter
    mock_index.query.assert_called_once_with(
        vector=[0.1] * 384,
        top_k=2,
        filter=filter_metadata,
        include_metadata=True
    )
