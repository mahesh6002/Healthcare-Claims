from langgraph.checkpoint.memory import MemorySaver

def get_memory_saver() -> MemorySaver:
    """
    Returns an instance of LangGraph MemorySaver for tracking agent state
    and memory across long-running conversation threads.
    """
    return MemorySaver()
