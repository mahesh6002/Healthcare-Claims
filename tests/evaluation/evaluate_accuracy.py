import os
import csv
import json
import argparse
import sys
import time
from typing import List, Dict, Any
from agent.graph import create_agent_graph
import structlog

logger = structlog.get_logger()

# Configuration for rate limiting and retries
API_CALL_DELAY = 2.0  # seconds between API calls
MAX_RETRIES = 3
RETRY_WAIT = 5  # seconds to wait between retries

# Set console to UTF-8 if supported
try:
    if hasattr(sys.stdout, 'reconfigure'):
        sys.stdout.reconfigure(encoding='utf-8')
except Exception:
    pass

def safe_print(text: str):
    try:
        sys.stdout.write(text + '\n')
        sys.stdout.flush()
    except UnicodeEncodeError:
        ascii_text = text.replace("┌", "+").replace("─", "-").replace("┬", "+").replace("┐", "+")
        ascii_text = ascii_text.replace("├", "+").replace("┼", "+").replace("┤", "+")
        ascii_text = ascii_text.replace("└", "+").replace("┴", "+").replace("┘", "+")
        ascii_text = ascii_text.replace("│", "|")
        sys.stdout.write(ascii_text + '\n')
        sys.stdout.flush()

def print_progress_bar(iteration: int, total: int, prefix: str = '', suffix: str = '', decimals: int = 1, length: int = 40, fill: str = '#', print_end: str = "\r"):
    """
    Renders a standard dependency-free console progress bar.
    """
    percent = ("{0:." + str(decimals) + "f}").format(100 * (iteration / float(total)))
    filled_length = int(length * iteration // total)
    bar = fill * filled_length + '-' * (length - filled_length)
    sys.stdout.write(f'\r{prefix} |{bar}| {percent}% {suffix}')
    sys.stdout.flush()
    if iteration == total:
        sys.stdout.write('\n')
        sys.stdout.flush()

def evaluate(dataset_path: str, output_path: str, limit: int):
    """
    Runs evaluation on the labeled claims dataset.
    """
    if not os.path.exists(dataset_path):
        print(f"Error: Dataset not found at {dataset_path}")
        sys.exit(1)

    # Read rows from CSV
    rows: List[Dict[str, str]] = []
    with open(dataset_path, "r", encoding="utf-8") as f:
        reader = csv.DictReader(f)
        for row in reader:
            rows.append(row)

    total_rows = len(rows)
    if limit > 0:
        rows = rows[:limit]
        total_rows = len(rows)

    print(f"Starting evaluation run on {total_rows} claims...")
    agent = create_agent_graph()
    
    results: List[Dict[str, Any]] = []
    exact_matches = 0
    top3_matches = 0
    category_matches = 0
    total_confidence = 0.0
    total_human_reviews = 0
    processed_count = 0

    for idx, row in enumerate(rows):
        claim_id = row.get("claim_id", f"EVAL-{idx:03d}")
        claim_text = row.get("claim_text", "")
        correct_code = row.get("correct_icd10_codes", "").strip()

        # Build initial state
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

        # Retry logic for agent invocation
        last_error = None
        for attempt in range(MAX_RETRIES):
            try:
                config = {"configurable": {"thread_id": f"eval-{claim_id}"}}
                final_state = agent.invoke(initial_state, config)

                suggestions = final_state.get("icd10_suggestions", [])
                predicted_codes = [item["code"].strip() for item in suggestions]
                top_predicted = predicted_codes[0] if predicted_codes else ""
                confidence = final_state.get("confidence_score", 0.0)
                human_review = final_state.get("human_review_required", False)

                # Match calculations
                exact_match = (top_predicted == correct_code)
                top3_match = (correct_code in predicted_codes[:3])

                correct_cat = correct_code[:3]
                pred_cat = top_predicted[:3] if top_predicted else ""
                category_match = (correct_cat == pred_cat and len(correct_cat) >= 3)

                # Keep track of aggregates
                if exact_match:
                    exact_matches += 1
                if top3_match:
                    top3_matches += 1
                if category_match:
                    category_matches += 1

                total_confidence += confidence
                if human_review:
                    total_human_reviews += 1

                results.append({
                    "claim_id": claim_id,
                    "claim_text": claim_text,
                    "correct_code": correct_code,
                    "predicted_code": top_predicted,
                    "all_predicted_codes": predicted_codes,
                    "exact_match": exact_match,
                    "top3_match": top3_match,
                    "category_match": category_match,
                    "confidence_score": confidence,
                    "human_review_required": human_review
                })
                last_error = None
                break  # Success, exit retry loop

            except Exception as e:
                last_error = str(e)
                logger.error("Exception during agent invocation", claim_id=claim_id, error=last_error, attempt=attempt + 1)

                if attempt < MAX_RETRIES - 1:
                    # Check if it's a retriable error (connection errors, rate limits)
                    is_retriable = any(keyword in last_error.lower() for keyword in
                                       ["connection", "rate limit", "429", "timeout", "temporarily unavailable"])

                    if is_retriable:
                        wait_time = RETRY_WAIT
                        print(f"\n  Retriable error detected. Waiting {wait_time}s before retry (attempt {attempt + 2}/{MAX_RETRIES})...")
                        time.sleep(wait_time)
                    else:
                        # Non-retriable error, don't retry
                        break

        # Handle final result after retries
        if last_error is not None:
            # All retries failed or non-retriable error
            results.append({
                "claim_id": claim_id,
                "claim_text": claim_text,
                "correct_code": correct_code,
                "predicted_code": "",
                "all_predicted_codes": [],
                "exact_match": False,
                "top3_match": False,
                "category_match": False,
                "confidence_score": 0.0,
                "human_review_required": True,
                "error": last_error
            })
            total_human_reviews += 1

        processed_count += 1
        print_progress_bar(processed_count, total_rows, prefix='Progress:', suffix=f'Complete ({processed_count}/{total_rows})', length=30)

        # Rate limiting: delay between claims to avoid hitting API limits
        if idx < len(rows) - 1:
            time.sleep(API_CALL_DELAY)

    # Save to output file
    os.makedirs(os.path.dirname(output_path), exist_ok=True)
    with open(output_path, "w", encoding="utf-8") as f:
        json.dump(results, f, indent=2)

    # Calculate percentages
    if total_rows > 0:
        exact_accuracy = (exact_matches / total_rows) * 100.0
        top3_accuracy = (top3_matches / total_rows) * 100.0
        category_accuracy = (category_matches / total_rows) * 100.0
        avg_confidence = total_confidence / total_rows
        human_review_rate = (total_human_reviews / total_rows) * 100.0
    else:
        exact_accuracy = top3_accuracy = category_accuracy = avg_confidence = human_review_rate = 0.0

    # Print summary table matching requested layout exactly
    safe_print("\n┌─────────────────────────┬────────┐")
    safe_print("│ Metric                  │ Score  │")
    safe_print("├─────────────────────────┼────────┤")
    safe_print(f"│ Exact Match Accuracy    │ {exact_accuracy:>5.1f}% │")
    safe_print(f"│ Top-3 Accuracy          │ {top3_accuracy:>5.1f}% │")
    safe_print(f"│ Category Match Accuracy │ {category_accuracy:>5.1f}% │")
    safe_print(f"│ Average Confidence      │ {avg_confidence:>6.2f} │")
    safe_print(f"│ Human Review Rate       │ {human_review_rate:>5.1f}% │")
    safe_print(f"│ Total Claims Tested     │ {total_rows:>6} │")
    safe_print("└─────────────────────────┴────────┘")
    safe_print(f"Full per-claim report saved to: {output_path}\n")

if __name__ == "__main__":
    current_dir = os.path.dirname(os.path.abspath(__file__))
    default_dataset = os.path.join(current_dir, "labeled_claims.csv")
    default_output = os.path.join(current_dir, "accuracy_report.json")

    parser = argparse.ArgumentParser(description="Evaluate accuracy of medical claims ICD-10 RAG Agent.")
    parser.add_argument("--dataset", default=default_dataset, help="Path to labeled CSV dataset")
    parser.add_argument("--output", default=default_output, help="Path to output JSON accuracy report")
    parser.add_argument("--limit", type=int, default=50, help="Limit number of claims to process (default 50)")

    args = parser.parse_args()
    evaluate(args.dataset, args.output, args.limit)
