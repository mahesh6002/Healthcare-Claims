import pytest
from unittest.mock import MagicMock, patch
from langchain_core.documents import Document
from langchain_core.messages import AIMessage

from agent.state import AgentState
from agent.nodes import retrieve_node, generate_suggestions_node, flag_review_node
from agent.graph import should_continue, create_agent_graph

def test_should_continue_high_confidence():
    state: AgentState = {
        "claim_id": "CLM-001",
        "claim_text": "text",
        "retrieved_docs": [],
        "icd10_suggestions": [],
        "confidence_score": 0.85,
        "human_review_required": False,
        "errors": [],
        "iteration_count": 1,
        "refined_query": None,
        "rationales": None
    }
    assert should_continue(state) == "end"

def test_should_continue_low_confidence_retry():
    state: AgentState = {
        "claim_id": "CLM-001",
        "claim_text": "text",
        "retrieved_docs": [],
        "icd10_suggestions": [],
        "confidence_score": 0.60,
        "human_review_required": False,
        "errors": [],
        "iteration_count": 1,
        "refined_query": "better query",
        "rationales": None
    }
    assert should_continue(state) == "retrieve"

def test_should_continue_low_confidence_max_iterations():
    state: AgentState = {
        "claim_id": "CLM-001",
        "claim_text": "text",
        "retrieved_docs": [],
        "icd10_suggestions": [],
        "confidence_score": 0.60,
        "human_review_required": False,
        "errors": [],
        "iteration_count": 2,
        "refined_query": "better query",
        "rationales": None
    }
    assert should_continue(state) == "flag_review"

def test_should_continue_errors():
    state: AgentState = {
        "claim_id": "CLM-001",
        "claim_text": "text",
        "retrieved_docs": [],
        "icd10_suggestions": [],
        "confidence_score": 0.90,
        "human_review_required": False,
        "errors": ["Some API call failed"],
        "iteration_count": 1,
        "refined_query": None,
        "rationales": None
    }
    assert should_continue(state) == "flag_review"

def test_flag_review_node():
    state: AgentState = {
        "claim_id": "CLM-100",
        "claim_text": "Notes",
        "retrieved_docs": [],
        "icd10_suggestions": [],
        "confidence_score": 0.5,
        "human_review_required": False,
        "errors": [],
        "iteration_count": 2,
        "refined_query": None,
        "rationales": None
    }
    update = flag_review_node(state)
    assert update["human_review_required"] is True

@patch("agent.nodes.retrieve_context")
def test_retrieve_node(mock_retrieve):
    mock_retrieve.return_value = [Document(page_content="Guideline: J20.9 applies to acute bronchitis.")]
    
    state: AgentState = {
        "claim_id": "CLM-101",
        "claim_text": "Patient has bronchitis",
        "retrieved_docs": [],
        "icd10_suggestions": [],
        "confidence_score": 0.0,
        "human_review_required": False,
        "errors": [],
        "iteration_count": 0,
        "refined_query": None,
        "rationales": None
    }
    
    update = retrieve_node(state)
    assert len(update["retrieved_docs"]) == 1
    assert update["iteration_count"] == 1
    assert "J20.9" in update["retrieved_docs"][0].page_content

@patch("agent.nodes.ChatGroq")
def test_generate_suggestions_node(mock_chat_groq):
    mock_llm_instance = MagicMock()
    mock_chat_groq.return_value = mock_llm_instance
    
    # Mock LLM JSON output response
    mock_llm_instance.invoke.return_value = AIMessage(
        content='''{
            "icd10_suggestions": [
                {"code": "J20.9", "description": "Acute bronchitis", "justification": "Patient diagnosed with bronchitis"}
            ],
            "confidence_score": 0.95,
            "rationales": "Explicit diagnosis in note.",
            "refined_query": ""
        }'''
    )
    
    state: AgentState = {
        "claim_id": "CLM-102",
        "claim_text": "Bronchitis notes",
        "retrieved_docs": [Document(page_content="retrieved guideline text")],
        "icd10_suggestions": [],
        "confidence_score": 0.0,
        "human_review_required": False,
        "errors": [],
        "iteration_count": 1,
        "refined_query": None,
        "rationales": None
    }
    
    update = generate_suggestions_node(state)
    assert len(update["icd10_suggestions"]) == 1
    assert update["icd10_suggestions"][0]["code"] == "J20.9"
    assert update["confidence_score"] == 0.95
    assert update["rationales"] == "Explicit diagnosis in note."
    assert update["refined_query"] is None

@patch("agent.nodes.ChatGroq")
@patch("agent.nodes.retrieve_context")
def test_full_graph_execution(mock_retrieve, mock_chat_groq):
    # Setup retrieve mock
    mock_retrieve.return_value = [Document(page_content="Guideline for bronchitis: J20.9", metadata={"source": "db.txt"})]
    
    # Setup LLM mock
    mock_llm_instance = MagicMock()
    mock_chat_groq.return_value = mock_llm_instance
    mock_llm_instance.invoke.return_value = AIMessage(
        content='''{
            "icd10_suggestions": [
                {"code": "J20.9", "description": "Acute bronchitis, unspecified", "justification": "cough and bronchitis"}
            ],
            "confidence_score": 0.90,
            "rationales": "Factual match found.",
            "refined_query": ""
        }'''
    )
    
    # Create the graph
    app = create_agent_graph()
    
    initial_state = {
        "claim_id": "CLM-E2E",
        "claim_text": "Coughing and bronchitis symptoms present.",
        "retrieved_docs": [],
        "icd10_suggestions": [],
        "confidence_score": 0.0,
        "human_review_required": False,
        "errors": [],
        "iteration_count": 0,
        "refined_query": None,
        "rationales": None
    }
    
    config = {"configurable": {"thread_id": "test-thread"}}
    final_state = app.invoke(initial_state, config)
    
    # Verify final state results
    assert len(final_state["retrieved_docs"]) == 1
    assert len(final_state["icd10_suggestions"]) == 1
    assert final_state["icd10_suggestions"][0]["code"] == "J20.9"
    assert final_state["confidence_score"] == 0.90
    assert final_state["human_review_required"] is False
    assert final_state["iteration_count"] == 1
