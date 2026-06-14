import os
import csv
import argparse
from typing import List, Set
from agent.graph import create_agent_graph
import structlog

logger = structlog.get_logger()

def calculate_metrics(predicted: Set[str], expected: Set[str]):
    """
    Computes precision, recall, and F1-score for code assignments.
    """
    if not predicted and not expected:
        return 1.0, 1.0, 1.0
    if not predicted or not expected:
        return 0.0, 0.0, 0.0
        
    true_positives = len(predicted.intersection(expected))
    precision = true_positives / len(predicted)
    recall = true_positives / len(expected)
    
    if precision + recall == 0:
        f1 = 0.0
    else:
        f1 = 2 * (precision * recall) / (precision + recall)
        
    return precision, recall, f1

def run_evaluation(dataset_path: str, output_path: str):
    """
    Runs the RAG coding agent on a labeled CSV dataset and records metrics.
    """
    if not os.path.exists(dataset_path):
        logger.error("Dataset file not found", path=dataset_path)
        raise FileNotFoundError(f"Dataset not found at {dataset_path}")
        
    logger.info("Starting accuracy evaluation", dataset=dataset_path)
    
    # Initialize the compiled LangGraph agent
    agent = create_agent_graph()
    
    results = []
    total_precision = 0.0
    total_recall = 0.0
    total_f1 = 0.0
    exact_matches = 0
    total_records = 0
    
    with open(dataset_path, "r", encoding="utf-8") as f:
        reader = csv.DictReader(f)
        for idx, row in enumerate(reader):
            claim_id = row.get("claim_id", f"EVAL-{idx:03d}")
            claim_text = row.get("claim_text", "")
            expected_codes_raw = row.get("correct_icd10_codes", "")
            
            # Expected codes are comma-separated strings
            expected_codes = {c.strip() for c in expected_codes_raw.split(",") if c.strip()}
            
            logger.info("Processing evaluation claim", claim_id=claim_id, index=idx)
            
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
            
            try:
                # Invoke the LangGraph workflow
                config = {"configurable": {"thread_id": f"eval-{claim_id}"}}
                final_state = agent.invoke(initial_state, config)
                
                predicted_codes = {item["code"].strip() for item in final_state.get("icd10_suggestions", [])}
                confidence = final_state.get("confidence_score", 0.0)
                human_review = final_state.get("human_review_required", False)
                errors = final_state.get("errors", [])
                
                precision, recall, f1 = calculate_metrics(predicted_codes, expected_codes)
                
                is_exact = predicted_codes == expected_codes
                if is_exact:
                    exact_matches += 1
                    
                total_precision += precision
                total_recall += recall
                total_f1 += f1
                total_records += 1
                
                results.append({
                    "claim_id": claim_id,
                    "expected": ",".join(expected_codes),
                    "predicted": ",".join(predicted_codes),
                    "precision": f"{precision:.2f}",
                    "recall": f"{recall:.2f}",
                    "f1_score": f"{f1:.2f}",
                    "confidence": f"{confidence:.2f}",
                    "human_review": str(human_review),
                    "errors": ";".join(errors)
                })
                
                logger.info("Finished evaluation claim", claim_id=claim_id, f1_score=f"{f1:.2f}", errors_count=len(errors))
            except Exception as e:
                logger.error("Failed to evaluate claim", claim_id=claim_id, error=str(e))
                results.append({
                    "claim_id": claim_id,
                    "expected": ",".join(expected_codes),
                    "predicted": "",
                    "precision": "0.00",
                    "recall": "0.00",
                    "f1_score": "0.00",
                    "confidence": "0.00",
                    "human_review": "True",
                    "errors": f"Evaluation exception: {str(e)}"
                })
                total_records += 1
                
    if total_records > 0:
        avg_precision = total_precision / total_records
        avg_recall = total_recall / total_records
        avg_f1 = total_f1 / total_records
        exact_match_rate = exact_matches / total_records
    else:
        avg_precision = avg_recall = avg_f1 = exact_match_rate = 0.0
        
    logger.info(
        "Evaluation run complete",
        total_records=total_records,
        avg_precision=f"{avg_precision:.4f}",
        avg_recall=f"{avg_recall:.4f}",
        avg_f1=f"{avg_f1:.4f}",
        exact_match_rate=f"{exact_match_rate:.4f}"
    )
    
    # Write details to output CSV
    with open(output_path, "w", newline="", encoding="utf-8") as f:
        fieldnames = ["claim_id", "expected", "predicted", "precision", "recall", "f1_score", "confidence", "human_review", "errors"]
        writer = csv.DictWriter(f, fieldnames=fieldnames)
        writer.writeheader()
        writer.writerows(results)
        
    print("\n" + "="*40)
    print("EVALUATION RESULTS SUMMARY")
    print("="*40)
    print(f"Total Evaluated Claims: {total_records}")
    print(f"Exact Match Rate:       {exact_match_rate * 100:.2f}%")
    print(f"Average Precision:      {avg_precision * 100:.2f}%")
    print(f"Average Recall:         {avg_recall * 100:.2f}%")
    print(f"Average F1-Score:       {avg_f1 * 100:.2f}%")
    print("="*40)

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Evaluate accuracy of medical claims ICD-10 coding suggestions agent.")
    parser.add_argument("--dataset", default="tests/evaluation_data.csv", help="Path to the labeled evaluation CSV dataset")
    parser.add_argument("--output", default="tests/evaluation_results.csv", help="Path to write the results details CSV file")
    
    args = parser.parse_args()
    
    try:
        run_evaluation(args.dataset, args.output)
    except Exception as exc:
        print(f"Evaluation failed: {exc}")
