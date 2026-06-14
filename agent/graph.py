from langgraph.graph import StateGraph, START, END
from agent.state import AgentState
from agent.nodes import retrieve_node, generate_suggestions_node, flag_review_node
from agent.memory import get_memory_saver
import structlog

logger = structlog.get_logger()

def should_continue(state: AgentState) -> str:
    """
    Determines whether the graph should continue retrieving context, flag for human review, or finish.
    """
    confidence = state.get("confidence_score", 0.0)
    iterations = state.get("iteration_count", 0)
    errors = state.get("errors", [])
    claim_id = state.get("claim_id", "unknown")
    
    if errors:
        logger.warning("Routing to flag_review due to errors in state", claim_id=claim_id, errors=errors)
        return "flag_review"
        
    if confidence >= 0.80:
        logger.info("Routing to end: High confidence reached", claim_id=claim_id, confidence=confidence)
        return "end"
        
    if iterations < 2:
        logger.info("Routing to retrieve: Low confidence, retrying context retrieval", claim_id=claim_id, confidence=confidence, iteration=iterations)
        return "retrieve"
    else:
        logger.warning("Routing to flag_review: Max iterations reached with low confidence", claim_id=claim_id, confidence=confidence, iteration=iterations)
        return "flag_review"

def create_agent_graph():
    """
    Creates and compiles the LangGraph state machine for medical claims coding suggestions.
    """
    workflow = StateGraph(AgentState)
    
    # Add nodes to graph
    workflow.add_node("retrieve", retrieve_node)
    workflow.add_node("generate", generate_suggestions_node)
    workflow.add_node("flag_review", flag_review_node)
    
    # Set entry point
    workflow.add_edge(START, "retrieve")
    
    # Connect retrieve node to generate node
    workflow.add_edge("retrieve", "generate")
    
    # Add conditional router from generate node
    workflow.add_conditional_edges(
        "generate",
        should_continue,
        {
            "retrieve": "retrieve",
            "flag_review": "flag_review",
            "end": END
        }
    )
    
    # Flag review node leads directly to END
    workflow.add_edge("flag_review", END)
    
    # Compile workflow with checkpointer memory
    memory = get_memory_saver()
    compiled_graph = workflow.compile(checkpointer=memory)
    
    return compiled_graph
