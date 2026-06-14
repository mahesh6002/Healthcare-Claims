"""
End-to-end live test script.
1. Ingests the sample_claim.txt into Pinecone (creates index if needed)
2. Queries the RAG agent via the LangGraph workflow
3. Prints the full JSON result
"""
import json
import sys
import os

# Ensure project root is on path
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from config.settings import settings
from ingestion.document_loader import load_document
from ingestion.chunker import split_documents
from ingestion.embedder import embed_and_upsert
from agent.graph import create_agent_graph

def main():
    print("=" * 60)
    print("STEP 1: INGESTING SAMPLE CLAIM INTO PINECONE")
    print("=" * 60)

    sample_path = os.path.join("tests", "fixtures", "sample_claim.txt")
    claim_id = "CLM-889104-A"

    # Load
    docs = load_document(sample_path, "sample_claim.txt", claim_id)
    print(f"  Loaded {len(docs)} document(s)")

    # Chunk
    chunks = split_documents(docs, chunk_size=settings.chunk_size, chunk_overlap=settings.chunk_overlap)
    print(f"  Split into {len(chunks)} chunk(s)")

    # Embed + Upsert
    count = embed_and_upsert(chunks, settings)
    print(f"  Upserted {count} vector(s) into Pinecone index '{settings.pinecone_index_name}'")

    print()
    print("=" * 60)
    print("STEP 2: RUNNING LANGGRAPH RAG AGENT")
    print("=" * 60)

    claim_text = (
        "Patient is a 51-year-old male with productive cough, rust-colored sputum, "
        "fever 101.8F, dyspnea. CXR shows right lower lobe consolidation with minor "
        "pleural effusion. WBC 14800 with left shift. Assessment: Acute community-acquired "
        "pneumonia, acute hypoxemic respiratory failure, mild asthma stable."
    )

    graph = create_agent_graph()

    initial_state = {
        "claim_id": claim_id,
        "claim_text": claim_text,
        "retrieved_docs": [],
        "icd10_suggestions": [],
        "confidence_score": 0.0,
        "human_review_required": False,
        "errors": [],
        "iteration_count": 0,
        "refined_query": None,
        "rationales": None
    }

    config = {"configurable": {"thread_id": f"e2e-live-{claim_id}"}}
    final_state = graph.invoke(initial_state, config)

    print()
    print("=" * 60)
    print("STEP 3: RAW JSON RESPONSE")
    print("=" * 60)

    # Build a serializable result
    result = {
        "claim_id": final_state.get("claim_id"),
        "icd10_suggestions": final_state.get("icd10_suggestions", []),
        "confidence_score": final_state.get("confidence_score", 0.0),
        "rationales": final_state.get("rationales"),
        "human_review_required": final_state.get("human_review_required", False),
        "errors": final_state.get("errors", []),
        "iteration_count": final_state.get("iteration_count", 0),
        "retrieved_docs_count": len(final_state.get("retrieved_docs", []))
    }

    print(json.dumps(result, indent=2))

    print()
    print("=" * 60)
    print("STEP 4: ICD-10 CODES SUGGESTED")
    print("=" * 60)
    for s in result["icd10_suggestions"]:
        print(f"  {s.get('code', 'N/A'):10s} | {s.get('description', 'N/A')}")
        print(f"             Justification: {s.get('justification', 'N/A')}")

    print()
    print("=" * 60)
    print("STEP 5: CONFIDENCE & REVIEW STATUS")
    print("=" * 60)
    print(f"  Confidence Score:       {result['confidence_score']}")
    print(f"  Human Review Required:  {result['human_review_required']}")
    print(f"  Iteration Count:        {result['iteration_count']}")
    print(f"  Errors:                 {result['errors'] if result['errors'] else 'None'}")
    print(f"  Retrieved Docs Count:   {result['retrieved_docs_count']}")

    print()
    print("=" * 60)
    print("STEP 6: LANGSMITH TRACE")
    print("=" * 60)
    if settings.langchain_tracing_v2 == "true" and settings.langchain_api_key:
        print(f"  LangSmith Project: {settings.langchain_project}")
        print(f"  Tracing Enabled:   Yes")
        print(f"  View traces at:    https://smith.langchain.com/o/default/projects/p/{settings.langchain_project}")
    else:
        print("  LangSmith tracing is not enabled.")

    print()
    print("=" * 60)
    print("E2E TEST COMPLETE")
    print("=" * 60)

if __name__ == "__main__":
    main()
