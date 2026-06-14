import pandas as pd
import os

# Load the dataset
df = pd.read_csv(r"C:\Users\srvar\Downloads\archive (1)\claims_main.csv")

print("Columns:", df.columns.tolist())
print("Total rows:", len(df))
print("\nSample primary_icd10_dx values:")
print(df['primary_icd10_dx'].head(10))

# Filter only rows where required columns are not null
filtered = df[
    df['primary_icd10_dx'].notna() &
    df['primary_icd10_desc'].notna() &
    df['outcome'].isin(['paid', 'denied'])
].copy()

print(f"\nFiltered rows: {len(filtered)}")

# Build claim_text from available columns
filtered['claim_text'] = (
    "Provider specialty: " + filtered['provider_specialty'].fillna('Unknown') +
    ". Place of service: " + filtered['place_of_service_desc'].fillna('Unknown') +
    ". Primary diagnosis: " + filtered['primary_icd10_desc'].fillna('') +
    ". Secondary diagnoses: " + filtered['secondary_icd10_dx'].fillna('None') +
    ". CPT procedure code: " + filtered['cpt_code'].fillna('Unknown').astype(str)
)

# Build output CSV
output = filtered[[
    'claim_id',
    'claim_text',
    'primary_icd10_dx'
]].rename(columns={
    'primary_icd10_dx': 'correct_icd10_codes'
})

# Take first 100 rows for initial test
output_sample = output.head(100)

# Save
os.makedirs("tests/evaluation", exist_ok=True)
output_sample.to_csv("tests/evaluation/labeled_claims.csv", index=False)

print(f"\n✅ Saved {len(output_sample)} claims to tests/evaluation/labeled_claims.csv")
print("\nSample row:")
print(output_sample.iloc[0].to_dict())