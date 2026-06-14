"""
Ingestion script for medical guidelines into Pinecone.
Populates the vector store with ICD-10 code reference data.
"""

import os
import sys
import time
from typing import List, Dict, Any

# Add parent directory to path
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from dotenv import load_dotenv
load_dotenv()

from langchain_huggingface import HuggingFaceEmbeddings
from langchain_pinecone import PineconeVectorStore
from pinecone import Pinecone
from config.settings import settings
import structlog

logger = structlog.get_logger()

# Comprehensive ICD-10 reference data for common medical conditions
ICD10_REFERENCE_DATA = [
    {
        "code": "G89.29",
        "description": "Other chronic pain",
        "clinical_criteria": "Persistent pain lasting more than 3 months, not specifically coded elsewhere. Patient reports ongoing pain affecting daily activities.",
        "common_symptoms": "Chronic pain, persistent discomfort, pain affecting sleep or daily activities",
        "related_codes": "G89.0,G89.1,G89.2,G89.3,G89.4"
    },
    {
        "code": "K57.30",
        "description": "Diverticulosis of intestine, unspecified site, without perforation or abscess",
        "clinical_criteria": "Presence of diverticula in the intestinal wall without perforation or abscess. Typically found in sigmoid colon.",
        "common_symptoms": "Abdominal pain, bloating, change in bowel habits, constipation or diarrhea",
        "related_codes": "K57.20,K57.32,K57.40,K57.50"
    },
    {
        "code": "M25.511",
        "description": "Pain in right shoulder",
        "clinical_criteria": "Pain localized to the right shoulder joint region, not elsewhere classified.",
        "common_symptoms": "Right shoulder pain, limited range of motion, shoulder tenderness",
        "related_codes": "M25.512,M75.10,M75.00,S43.40"
    },
    {
        "code": "J45.41",
        "description": "Moderate persistent asthma, uncomplicated",
        "clinical_criteria": "Moderate persistent asthma with symptoms occurring daily, requiring daily inhaled corticosteroid therapy.",
        "common_symptoms": "Daily wheezing, shortness of breath, chest tightness, coughing, nighttime symptoms",
        "related_codes": "J45.40,J45.42,J45.50,J45.51"
    },
    {
        "code": "I10",
        "description": "Essential (primary) hypertension",
        "clinical_criteria": "Systolic BP >= 130 mmHg or diastolic BP >= 80 mmHg on repeated measurements, without secondary cause.",
        "common_symptoms": "Often asymptomatic, headaches, shortness of breath, nosebleeds",
        "related_codes": "I15.0,I15.1,I15.2,I10.0"
    },
    {
        "code": "F41.1",
        "description": "Generalized anxiety disorder",
        "clinical_criteria": "Excessive anxiety and worry for >= 6 months, difficulty controlling worry, associated with restlessness, fatigue, poor concentration.",
        "common_symptoms": "Excessive worry, restlessness, fatigue, difficulty concentrating, irritability, muscle tension",
        "related_codes": "F41.0,F40.1,F32.0,F33.1"
    },
    {
        "code": "I25.10",
        "description": "Atherosclerotic heart disease of native coronary artery without angina pectoris",
        "clinical_criteria": "Coronary artery atherosclerosis without current angina symptoms. May have history of MI or revascularization.",
        "common_symptoms": "Often asymptomatic, may have chest pain with exertion or history of cardiac events",
        "related_codes": "I25.11,I25.12,I25.5,I25.6"
    },
    {
        "code": "K21.0",
        "description": "Gastro-esophageal reflux disease with esophagitis",
        "clinical_criteria": "GERD with endoscopic evidence of esophageal inflammation or erosions.",
        "common_symptoms": "Heartburn, acid regurgitation, chest pain, dysphagia, chronic cough",
        "related_codes": "K21.9,R12,R63.5"
    },
    {
        "code": "E11.9",
        "description": "Type 2 diabetes mellitus without complications",
        "clinical_criteria": "Diabetes mellitus type 2, fasting glucose >= 126 mg/dL or HbA1c >= 6.5%, without documented complications.",
        "common_symptoms": "Polyuria, polydipsia, polyphagia, fatigue, blurred vision, slow healing wounds",
        "related_codes": "E11.65,E11.40,E11.51,E10.9"
    },
    {
        "code": "J06.9",
        "description": "Acute upper respiratory infection, unspecified",
        "clinical_criteria": "Upper respiratory infection not otherwise specified. Common cold, viral pharyngitis, viral rhinitis.",
        "common_symptoms": "Runny nose, sore throat, cough, sneezing, mild fever, nasal congestion",
        "related_codes": "J02.9,J01.90,J00"
    },
    {
        "code": "J18.9",
        "description": "Pneumonia, unspecified organism",
        "clinical_criteria": "Pneumonia with chest X-ray findings but no specific organism identified.",
        "common_symptoms": "Cough with sputum, fever, chills, chest pain, shortness of breath",
        "related_codes": "J18.0,J18.1,J18.8,J15.9"
    },
    {
        "code": "I21.9",
        "description": "Acute myocardial infarction, unspecified",
        "clinical_criteria": "Acute MI without ST elevation (NSTEMI) or unspecified type. Troponin elevation with chest pain.",
        "common_symptoms": "Chest pain, shortness of breath, sweating, nausea, pain radiating to arm or jaw",
        "related_codes": "I21.3,I21.4,I21.1,I22.9"
    },
    {
        "code": "F20.9",
        "description": "Schizophrenia, unspecified",
        "clinical_criteria": "Schizophrenia not otherwise specified. Presence of delusions, hallucinations, disorganized speech for >= 1 month.",
        "common_symptoms": "Delusions, hallucinations, disorganized thinking, flat affect, social withdrawal",
        "related_codes": "F20.0,F20.1,F20.2,F20.5"
    },
    {
        "code": "M54.5",
        "description": "Low back pain",
        "clinical_criteria": "Pain localized to lumbar region, not due to specified pathology or radiculopathy.",
        "common_symptoms": "Lower back pain, limited spinal motion, muscle spasm, pain with movement",
        "related_codes": "M51.9,M48.50,S33.5"
    },
    {
        "code": "E78.5",
        "description": "Hyperlipidemia, unspecified",
        "clinical_criteria": "Elevated lipids (cholesterol or triglycerides) not otherwise specified.",
        "common_symptoms": "Often asymptomatic, may have xanthomas, arcus senilis with severe disease",
        "related_codes": "E78.0,E78.1,E78.2,E78.4"
    },
    {
        "code": "J44.1",
        "description": "Chronic obstructive pulmonary disease with acute exacerbation",
        "clinical_criteria": "COPD with worsening symptoms requiring additional treatment, often due to infection.",
        "common_symptoms": "Increased dyspnea, increased sputum volume, increased sputum purulence, wheezing",
        "related_codes": "J44.0,J44.9,J43.9"
    },
    {
        "code": "J96.01",
        "description": "Acute respiratory failure",
        "clinical_criteria": "Sudden onset respiratory failure requiring immediate intervention. Hypoxemia and/or hypercapnia.",
        "common_symptoms": "Dyspnea, cyanosis, rapid breathing, confusion, use of accessory muscles",
        "related_codes": "J96.00,J96.02,J96.11,J96.21"
    },
    {
        "code": "K92.1",
        "description": "Gastrointestinal hemorrhage, unspecified",
        "clinical_criteria": "Bleeding from GI tract without specified source. May be upper or lower GI.",
        "common_symptoms": "Melena, hematemesis, hematochezia, anemia symptoms, abdominal pain",
        "related_codes": "K92.0,K92.2,K22.6"
    },
    {
        "code": "I50.9",
        "description": "Heart failure, unspecified",
        "clinical_criteria": "Heart failure with reduced ejection fraction (HFrEF) or preserved ejection fraction (HFpEF) without further specification.",
        "common_symptoms": "Dyspnea, fatigue, peripheral edema, orthopnea, paroxysmal nocturnal dyspnea",
        "related_codes": "I50.11,I50.23,I50.32,I50.41"
    },
    {
        "code": "O80",
        "description": "Encounter for full-term uncomplicated delivery",
        "clinical_criteria": "Single delivery at 37+ weeks gestation, vaginal or cesarean, without complications.",
        "common_symptoms": "Labor, delivery, no maternal or fetal complications documented",
        "related_codes": "O68,O70,O72,Z38.00"
    },
    {
        "code": "Z66.0",
        "description": "Do not resuscitate",
        "clinical_criteria": "Patient has advance directive refusing resuscitation efforts.",
        "common_symptoms": "Documented DNR status, advance directive",
        "related_codes": "Z66.1,Z66.2,Z66.3"
    },
    {
        "code": "F32.1",
        "description": "Major depressive disorder, moderate",
        "clinical_criteria": "Moderate depression with 5+ symptoms present most of day for >= 2 weeks.",
        "common_symptoms": "Depressed mood, loss of interest, weight change, sleep disturbance, fatigue, guilt, concentration problems",
        "related_codes": "F32.0,F32.2,F33.1,F31.3"
    },
    {
        "code": "F10.20",
        "description": "Alcohol abuse, uncomplicated",
        "clinical_criteria": "Pattern of alcohol use causing clinically significant impairment without dependence symptoms.",
        "common_symptoms": "Recurrent alcohol use, failure to fulfill roles, legal problems, social/interpersonal problems",
        "related_codes": "F10.21,F10.220,F10.230"
    },
    {
        "code": "A41.9",
        "description": "Sepsis, unspecified organism",
        "clinical_criteria": "Life-threatening organ dysfunction caused by dysregulated host response to infection, organism unspecified.",
        "common_symptoms": "Fever or hypothermia, altered mental status, hypotension, tachypnea, elevated lactate",
        "related_codes": "A41.0,A41.1,A41.2,A41.51"
    },
    {
        "code": "G43.909",
        "description": "Migraine, unspecified, not intractable, without status migrainosus",
        "clinical_criteria": "Migraine headache without aura, not in refractory period, not meeting other criteria.",
        "common_symptoms": "Unilateral headache, photophobia, phonophobia, nausea, throbbing pain",
        "related_codes": "G43.001,G43.101,G43.909"
    },
    {
        "code": "I48.91",
        "description": "Unspecified atrial fibrillation",
        "description": "Irregularly irregular rhythm without clear etiology specified.",
        "clinical_criteria": "ECG showing atrial fibrillation with ventricular response, no clear cause identified.",
        "common_symptoms": "Palpitations, dizziness, shortness of breath, fatigue, irregular heartbeat",
        "related_codes": "I48.0,I48.1,I48.2,I48.92"
    },
    {
        "code": "C18.9",
        "description": "Malignant neoplasm of colon, unspecified",
        "clinical_criteria": "Colon cancer without specific location documentation.",
        "common_symptoms": "Change in bowel habits, blood in stool, weight loss, abdominal pain",
        "related_codes": "C18.0,C18.1,C18.2,C18.7"
    },
    {
        "code": "C50.911",
        "description": "Malignant neoplasm of right breast, female",
        "clinical_criteria": "Breast cancer in right breast of female patient.",
        "common_symptoms": "Breast lump, nipple discharge, skin changes, breast pain",
        "related_codes": "C50.111,C50.211,C50.311,C50.811"
    },
    {
        "code": "S72.001D",
        "description": "Fracture of unspecified femoral neck, subsequent encounter for closed fracture",
        "clinical_criteria": "Femoral neck fracture managed with subsequent care, closed fracture type.",
        "common_symptoms": "Hip pain, inability to bear weight, external rotation of leg",
        "related_codes": "S72.001,S72.002,S72.003"
    },
    {
        "code": "E66.9",
        "description": "Obesity, unspecified",
        "clinical_criteria": "BMI >= 30 without specification of etiology.",
        "common_symptoms": "Excess body weight, increased BMI, may have metabolic complications",
        "related_codes": "E66.01,E66.2,E66.9"
    },
    {
        "code": "R10.9",
        "description": "Unspecified abdominal pain",
        "clinical_criteria": "Abdominal pain without specified etiology or location.",
        "common_symptoms": "Abdominal discomfort, pain, tenderness without clear cause",
        "related_codes": "R10.10,R10.11,R10.13"
    },
    {
        "code": "M79.1",
        "description": "Nonarthritic pain syndrome",
        "clinical_criteria": "Pain in soft tissues not due to arthritis or joint pathology.",
        "common_symptoms": "Muscle pain, soft tissue tenderness, pain not associated with joint inflammation",
        "related_codes": "M79.10,M79.12"
    },
    {
        "code": "J02.9",
        "description": "Acute pharyngitis, unspecified",
        "clinical_criteria": "Inflammation of pharynx without specified cause.",
        "common_symptoms": "Sore throat, difficulty swallowing, pharyngeal erythema, fever",
        "related_codes": "J02.0,J02.8,J03.9"
    },
    {
        "code": "K57.32",
        "description": "Diverticulitis of large intestine without perforation or abscess",
        "clinical_criteria": "Inflammation of diverticula in large intestine without complications.",
        "common_symptoms": "Left lower quadrant pain, fever, changed bowel habits, nausea",
        "related_codes": "K57.30,K57.20,K57.12"
    },
    {
        "code": "N39.0",
        "description": "Urinary tract infection, site not specified",
        "clinical_criteria": "Infection of urinary system without specific location.",
        "common_symptoms": "Dysuria, frequency, urgency, suprapubic pain, hematuria",
        "related_codes": "N30.00,N10"
    },
    {
        "code": "I35.0",
        "description": "Nonrheumatic aortic (valve) stenosis",
        "clinical_criteria": "Aortic valve narrowing due to calcification or other nonrheumatic cause.",
        "common_symptoms": "Chest pain, syncope, dyspnea on exertion, systolic murmur",
        "related_codes": "I35.1,I35.2,I06.0"
    },
    {
        "code": "G47.33",
        "description": "Obstructive sleep apnea (adult) (pediatric)",
        "clinical_criteria": "Recurrent episodes of upper airway obstruction during sleep with hypoxia.",
        "common_symptoms": "Snoring, witnessed apneas, daytime sleepiness, morning headache",
        "related_codes": "G47.30,G47.31,G47.32"
    },
    {
        "code": "E03.9",
        "description": "Hypothyroidism, unspecified",
        "clinical_criteria": "Underactive thyroid without specification of cause.",
        "common_symptoms": "Fatigue, weight gain, cold intolerance, constipation, dry skin, hair loss",
        "related_codes": "E03.0,E03.1,E03.8"
    },
    {
        "code": "J44.0",
        "description": "Chronic obstructive pulmonary disease with acute lower respiratory infection",
        "clinical_criteria": "COPD with concurrent respiratory infection requiring treatment.",
        "common_symptoms": "Increased cough, sputum production, dyspnea, fever with infection",
        "related_codes": "J44.1,J44.9,J43.9"
    },
    {
        "code": "F33.1",
        "description": "Major depressive disorder, recurrent, moderate",
        "clinical_criteria": "Recurrent depressive episodes with moderate severity.",
        "common_symptoms": "Depressed mood, loss of interest, weight change, sleep disturbance, guilt",
        "related_codes": "F33.0,F33.2,F32.1"
    },
    {
        "code": "M51.9",
        "description": "Intervertebral disc disorder, unspecified",
        "clinical_criteria": "Disc pathology without specification of type or location.",
        "common_symptoms": "Back pain, radiculopathy, disc herniation symptoms",
        "related_codes": "M51.0,M51.1,M51.2"
    },
    {
        "code": "I10.0",
        "description": "Essential (primary) hypertension, malignant",
        "clinical_criteria": "Severe hypertension with end-organ damage.",
        "common_symptoms": "Severe headache, visual changes, chest pain, papilledema",
        "related_codes": "I10,I15.0"
    },
    {
        "code": "R05",
        "description": "Cough",
        "clinical_criteria": "Cough as primary symptom without identified etiology.",
        "common_symptoms": "Persistent cough, productive or nonproductive, may be acute or chronic",
        "related_codes": "R05.0,R05.1,R05.2"
    },
    {
        "code": "J45.909",
        "description": "Unspecified asthma, uncomplicated",
        "clinical_criteria": "Asthma without specification of severity or control status.",
        "common_symptoms": "Wheezing, shortness of breath, chest tightness, coughing",
        "related_codes": "J45.40,J45.50,J45.901"
    },
    {
        "code": "S06.0",
        "description": "Concussion",
        "clinical_criteria": "Traumatic brain injury with transient neurological dysfunction.",
        "common_symptoms": "Headache, confusion, dizziness, memory problems, nausea after head trauma",
        "related_codes": "S06.0X0,S06.0X9"
    },
    {
        "code": "M75.00",
        "description": "Unspecified rotator cuff tear or sprain of shoulder region",
        "clinical_criteria": "Rotator cuff injury without specification of tear vs sprain.",
        "common_symptoms": "Shoulder pain, weakness, limited range of motion, nighttime pain",
        "related_codes": "M75.10,M75.12,S43.4"
    },
    {
        "code": "K59.00",
        "description": "Constipation, unspecified",
        "clinical_criteria": "Infrequent bowel movements without identified cause.",
        "common_symptoms": "Hard stools, straining, incomplete evacuation, fewer than 3 BMs/week",
        "related_codes": "K59.01,K59.09"
    },
    {
        "code": "R51",
        "description": "Headache",
        "clinical_criteria": "Head pain as primary complaint without specification of type.",
        "common_symptoms": "Head pain, pressure, throbbing, localized or generalized",
        "related_codes": "R51.0,R51.9"
    },
    {
        "code": "J34.9",
        "description": "Unspecified nasal disorder",
        "clinical_criteria": "Nasal pathology without specific diagnosis.",
        "common_symptoms": "Nasal congestion, discharge, facial pain, sinus pressure",
        "related_codes": "J01.90,J32.9"
    },
    {
        "code": "Z34.00",
        "description": "Encounter for supervision of normal pregnancy, unspecified trimester",
        "clinical_criteria": "Routine prenatal care for uncomplicated pregnancy.",
        "common_symptoms": "Pregnant patient presenting for routine prenatal visits",
        "related_codes": "Z34.01,Z34.02,Z34.03"
    },
    {
        "code": "E16.2",
        "description": "Hypoglycemia, unspecified",
        "clinical_criteria": "Low blood glucose without specification of cause.",
        "common_symptoms": "Shakiness, sweating, dizziness, confusion, hunger, rapid heartbeat",
        "related_codes": "E16.0,E16.1"
    },
    {
        "code": "R55",
        "description": "Syncope and collapse",
        "clinical_criteria": "Transient loss of consciousness with spontaneous recovery.",
        "common_symptoms": "Fainting, loss of consciousness, lightheadedness, may have precipitating factors",
        "related_codes": "R55.0,R55.1,R55.9"
    }
]


def create_documents_from_icd10(data: List[Dict[str, str]]) -> List[Dict[str, Any]]:
    """Convert ICD-10 reference data to documents for embedding."""
    documents = []
    for item in data:
        # Create comprehensive text for embedding
        content = f"""
ICD-10 Code: {item['code']}
Description: {item['description']}
Clinical Criteria: {item['clinical_criteria']}
Common Symptoms: {item['common_symptoms']}
Related Codes: {item['related_codes']}
"""
        doc = {
            "content": content.strip(),
            "metadata": {
                "code": item['code'],
                "description": item['description'],
                "source": "ICD-10 Reference Guidelines"
            }
        }
        documents.append(doc)
    return documents


def ingest_medical_guidelines():
    """Main function to ingest medical guidelines into Pinecone."""
    print("=" * 60)
    print("ICD-10 Medical Guidelines Ingestion Script")
    print("=" * 60)

    # Initialize Pinecone
    print("\n[1/5] Initializing Pinecone client...")
    pc = Pinecone(api_key=settings.pinecone_api_key.get_secret_value())

    # Connect to index
    index_name = settings.pinecone_index_name
    print(f"Connecting to index: {index_name}")

    try:
        index = pc.Index(index_name)
    except Exception as e:
        print(f"ERROR: Failed to connect to index: {e}")
        sys.exit(1)

    # Get current stats
    print("\n[2/5] Checking current index state...")
    try:
        stats = index.describe_index_stats()
        current_vectors = stats.get('total_vector_count', 0)
        print(f"Current vector count: {current_vectors}")
    except Exception as e:
        print(f"Warning: Could not get index stats: {e}")
        current_vectors = 0

    # Initialize embeddings
    print("\n[3/5] Initializing embeddings model...")
    embeddings = HuggingFaceEmbeddings(
        model_name="sentence-transformers/all-MiniLM-L6-v2",
        model_kwargs={'device': 'cpu'}
    )

    # Create documents
    print("\n[4/5] Preparing ICD-10 reference documents...")
    documents = create_documents_from_icd10(ICD10_REFERENCE_DATA)
    print(f"Created {len(documents)} documents for ingestion")

    # Show sample
    print("\nSample document content:")
    print("-" * 40)
    print(documents[0]['content'][:300] + "...")
    print("-" * 40)

    # Ingest into Pinecone
    print("\n[5/5] Ingesting documents into Pinecone...")

    # Create vector store and add documents
    vector_store = PineconeVectorStore(
        index=index,
        embedding=embeddings
    )

    # Add documents in batches
    batch_size = 10
    total_added = 0

    for i in range(0, len(documents), batch_size):
        batch = documents[i:i + batch_size]
        texts = [doc['content'] for doc in batch]
        metadatas = [doc['metadata'] for doc in batch]

        vector_store.add_texts(texts=texts, metadatas=metadatas)
        total_added += len(batch)
        print(f"  Added batch {i // batch_size + 1}/{(len(documents) + batch_size - 1) // batch_size} ({total_added}/{len(documents)} vectors)")
        time.sleep(0.5)  # Small delay between batches

    # Verify ingestion
    print("\n" + "=" * 60)
    print("Verification:")
    print("=" * 60)

    try:
        stats = index.describe_index_stats()
        new_vector_count = stats.get('total_vector_count', 0)
        vectors_added = new_vector_count - current_vectors

        print(f"  Previous vector count: {current_vectors}")
        print(f"  New vector count: {new_vector_count}")
        print(f"  Vectors added: {vectors_added}")
        print(f"  Dimensions: {stats.get('dimension', 'N/A')}")

        if vectors_added > 0:
            print("\n✓ SUCCESS: Pinecone index has been populated!")
        else:
            print("\n⚠ WARNING: No new vectors added. Check if data already exists.")

    except Exception as e:
        print(f"Warning: Could not verify ingestion: {e}")

    print("\n" + "=" * 60)
    print("Ingestion complete!")
    print("=" * 60)


if __name__ == "__main__":
    ingest_medical_guidelines()