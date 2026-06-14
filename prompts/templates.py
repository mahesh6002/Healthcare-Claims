# Prompt Templates for Healthcare Claims RAG Agent

HUMAN_PROMPT_TEMPLATE = """
Here is the patient medical claim note to analyze:
---
{claim_text}
---

Here is the retrieved clinical context and coding guidelines from our database:
---
{context_text}
---

Analyze the claim note and context, and assign the appropriate ICD-10-CM codes. Return the result in the exact JSON format specified in the system instructions.
"""
