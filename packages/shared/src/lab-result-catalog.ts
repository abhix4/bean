// User-supplied lab entry suggestions. These describe the labels a report may use.
const catalog = `KIDNEY FUNCTION TESTS (KFT/RFT)
Serum Creatinine | mg/dL, µmol/L | Serum/Plasma
Blood Urea | mg/dL, mmol/L | Serum/Plasma
Blood Urea Nitrogen (BUN) | mg/dL | Serum/Plasma
BUN/Creatinine Ratio | Ratio | Calculated
Estimated Glomerular Filtration Rate (eGFR) | mL/min/1.73 m² | Calculated
Cystatin C | mg/L | Serum/Plasma
Cystatin C-based eGFR | mL/min/1.73 m² | Calculated
Combined Creatinine-Cystatin C eGFR | mL/min/1.73 m² | Calculated
Creatinine Clearance (CrCl) | mL/min | Timed Urine + Serum
Uric Acid | mg/dL, µmol/L | Serum/Plasma

ELECTROLYTES AND ACID-BASE BALANCE
Sodium (Na) | mmol/L, mEq/L | Serum/Plasma
Potassium (K) | mmol/L, mEq/L | Serum/Plasma
Chloride (Cl) | mmol/L, mEq/L | Serum/Plasma
Bicarbonate (HCO3) | mmol/L, mEq/L | Serum/Plasma/Whole Blood
Total Carbon Dioxide (TCO2) | mmol/L | Serum/Plasma
Total Calcium | mg/dL, mmol/L | Serum/Plasma
Ionized Calcium | mmol/L, mg/dL | Whole Blood/Serum
Corrected Calcium | mg/dL, mmol/L | Calculated
Phosphorus/Phosphate | mg/dL, mmol/L | Serum/Plasma
Magnesium (Mg) | mg/dL, mmol/L | Serum/Plasma
Anion Gap | mmol/L, mEq/L | Calculated
Blood pH | Unitless | Arterial/Venous Whole Blood
Partial Pressure of Carbon Dioxide (pCO2) | mmHg, kPa | Arterial/Venous Whole Blood
Base Excess | mmol/L | Whole Blood
Serum Osmolality | mOsm/kg | Serum

URINE PROTEIN AND ALBUMIN
Urine Protein | mg/dL, mg/L | Spot Urine
Urine Albumin | mg/L, mg/dL | Spot Urine
Urine Microalbumin | mg/L | Spot Urine
Urine Creatinine | mg/dL, mmol/L | Spot Urine
Urine Albumin-to-Creatinine Ratio (UACR/ACR) | mg/g, mg/mmol | Spot Urine
Urine Protein-to-Creatinine Ratio (UPCR/PCR) | mg/g, g/g, mg/mmol | Spot Urine
24-Hour Urine Protein | mg/24h, g/24h | 24-Hour Urine
24-Hour Urine Albumin | mg/24h | 24-Hour Urine
24-Hour Urine Creatinine | mg/24h, g/24h | 24-Hour Urine
Urine Protein Dipstick | Negative, Trace, 1+ to 4+ | Spot Urine

URINE ROUTINE AND MICROSCOPY
Urine Colour | Categorical | Urine
Urine Appearance/Clarity | Categorical | Urine
Urine Specific Gravity | Unitless | Urine
Urine pH | Unitless | Urine
Urine Glucose | mg/dL, Qualitative | Urine
Urine Ketones | mg/dL, Qualitative | Urine
Urine Blood/Hemoglobin | Qualitative, Semi-quantitative | Urine
Urine Bilirubin | Qualitative | Urine
Urine Urobilinogen | mg/dL, EU/dL | Urine
Urine Nitrite | Positive/Negative | Urine
Leukocyte Esterase | Qualitative, Semi-quantitative | Urine
Urine Red Blood Cells (RBC) | cells/HPF, cells/µL | Urine
Urine White Blood Cells (WBC/Pus Cells) | cells/HPF, cells/µL | Urine
Urine Epithelial Cells | cells/HPF | Urine
Dysmorphic Red Blood Cells | % | Urine
Acanthocytes | % | Urine
Hyaline Casts | casts/LPF | Urine
Granular Casts | casts/LPF | Urine
Red Blood Cell Casts | casts/LPF | Urine
White Blood Cell Casts | casts/LPF | Urine
Waxy Casts | casts/LPF | Urine
Fatty Casts | casts/LPF | Urine
Oval Fat Bodies | Present/Absent, cells/HPF | Urine
Urine Crystals | Type/Quantity | Urine
Urine Bacteria | Qualitative, cells/µL | Urine
Urine Yeast | Qualitative, cells/HPF | Urine
Urine Mucus | Qualitative | Urine
Urine Culture | CFU/mL | Midstream Urine
Antibiotic Susceptibility | S/I/R, MIC µg/mL | Cultured Urine Isolate

COMPLETE BLOOD COUNT (CBC)
Hemoglobin (Hb) | g/dL, g/L | EDTA Whole Blood
Hematocrit (HCT/PCV) | % | EDTA Whole Blood
Red Blood Cell Count (RBC) | million/µL, ×10^12/L | EDTA Whole Blood
White Blood Cell Count (WBC/TLC) | cells/µL, ×10^9/L | EDTA Whole Blood
Platelet Count | cells/µL, ×10^9/L, lakh/µL | EDTA Whole Blood
Mean Corpuscular Volume (MCV) | fL | EDTA Whole Blood
Mean Corpuscular Hemoglobin (MCH) | pg | EDTA Whole Blood
Mean Corpuscular Hemoglobin Concentration (MCHC) | g/dL | EDTA Whole Blood
Red Cell Distribution Width (RDW-CV) | % | EDTA Whole Blood
Red Cell Distribution Width (RDW-SD) | fL | EDTA Whole Blood
Mean Platelet Volume (MPV) | fL | EDTA Whole Blood
Platelet Distribution Width (PDW) | fL, % | EDTA Whole Blood
Plateletcrit (PCT) | % | EDTA Whole Blood
Neutrophils/Polymorphonuclear Neutrophils (PMN) | % | EDTA Whole Blood
Lymphocytes | % | EDTA Whole Blood
Monocytes | % | EDTA Whole Blood
Eosinophils | % | EDTA Whole Blood
Basophils | % | EDTA Whole Blood
Absolute Neutrophil Count (ANC) | cells/µL, ×10^9/L | EDTA Whole Blood
Absolute Lymphocyte Count (ALC) | cells/µL, ×10^9/L | EDTA Whole Blood
Absolute Monocyte Count (AMC) | cells/µL, ×10^9/L | EDTA Whole Blood
Absolute Eosinophil Count (AEC) | cells/µL, ×10^9/L | EDTA Whole Blood
Absolute Basophil Count (ABC) | cells/µL, ×10^9/L | EDTA Whole Blood
Immature Granulocytes | %, cells/µL | EDTA Whole Blood
Reticulocyte Count | %, cells/µL | EDTA Whole Blood
Reticulocyte Hemoglobin (RET-He/CHr) | pg | EDTA Whole Blood

IRON PROFILE AND ANEMIA
Serum Iron | µg/dL, µmol/L | Serum
Ferritin | ng/mL, µg/L | Serum/Plasma
Transferrin | mg/dL, g/L | Serum
Total Iron Binding Capacity (TIBC) | µg/dL, µmol/L | Serum
Unsaturated Iron Binding Capacity (UIBC) | µg/dL, µmol/L | Serum
Transferrin Saturation (TSAT) | % | Calculated
Vitamin B12 | pg/mL, pmol/L | Serum
Folate/Folic Acid | ng/mL, nmol/L | Serum
Erythropoietin (EPO) | mIU/mL | Serum
Peripheral Blood Smear | Morphological Findings | Whole Blood

BONE AND MINERAL METABOLISM (CKD-MBD)
Intact Parathyroid Hormone (iPTH) | pg/mL, pmol/L | Serum/EDTA Plasma
Total Calcium | mg/dL, mmol/L | Serum
Ionized Calcium | mmol/L, mg/dL | Whole Blood/Serum
Phosphorus | mg/dL, mmol/L | Serum
Alkaline Phosphatase (ALP) | U/L | Serum
Bone-Specific Alkaline Phosphatase | µg/L, U/L | Serum
25-Hydroxy Vitamin D (25-OH Vitamin D) | ng/mL, nmol/L | Serum
1,25-Dihydroxy Vitamin D (Calcitriol) | pg/mL, pmol/L | Serum
Calcium-Phosphorus Product | mg²/dL² | Calculated

LIVER FUNCTION AND SERUM PROTEINS (LFT)
Serum Albumin | g/dL, g/L | Serum
Total Protein | g/dL, g/L | Serum
Globulin | g/dL, g/L | Serum/Calculated
Albumin-to-Globulin Ratio (A/G Ratio) | Ratio | Calculated
Alanine Aminotransferase (ALT/SGPT) | U/L | Serum
Aspartate Aminotransferase (AST/SGOT) | U/L | Serum
Alkaline Phosphatase (ALP) | U/L | Serum
Gamma-Glutamyl Transferase (GGT) | U/L | Serum
Total Bilirubin | mg/dL, µmol/L | Serum
Direct Bilirubin | mg/dL, µmol/L | Serum
Indirect Bilirubin | mg/dL, µmol/L | Calculated
Lactate Dehydrogenase (LDH) | U/L | Serum

LIPID PROFILE
Total Cholesterol | mg/dL, mmol/L | Serum/Plasma
Low-Density Lipoprotein (LDL) | mg/dL, mmol/L | Serum/Plasma
High-Density Lipoprotein (HDL) | mg/dL, mmol/L | Serum/Plasma
Very Low-Density Lipoprotein (VLDL) | mg/dL, mmol/L | Serum/Calculated
Triglycerides | mg/dL, mmol/L | Serum/Plasma
Non-HDL Cholesterol | mg/dL, mmol/L | Calculated
Total Cholesterol/HDL Ratio | Ratio | Calculated
LDL/HDL Ratio | Ratio | Calculated
Apolipoprotein A1 (ApoA1) | mg/dL, g/L | Serum
Apolipoprotein B (ApoB) | mg/dL, g/L | Serum
Lipoprotein(a) | mg/dL, nmol/L | Serum/Plasma

DIABETES AND GLUCOSE METABOLISM
Fasting Blood Glucose (FBS) | mg/dL, mmol/L | Plasma
Postprandial Blood Glucose (PPBS) | mg/dL, mmol/L | Plasma
Random Blood Glucose (RBS) | mg/dL, mmol/L | Plasma
Glycated Hemoglobin (HbA1c) | %, mmol/mol | EDTA Whole Blood
Estimated Average Glucose (eAG) | mg/dL, mmol/L | Calculated
Fructosamine | µmol/L | Serum
Glycated Albumin | % | Serum
Fasting Insulin | µIU/mL, pmol/L | Serum
C-Peptide | ng/mL, nmol/L | Serum/Plasma

AUTOIMMUNE AND GLOMERULAR DISEASE MARKERS
Anti-PLA2R Antibody | RU/mL, Positive/Negative | Serum
Anti-THSD7A Antibody | Assay-specific, Qualitative | Serum
Antinuclear Antibody (ANA) | Titer, Positive/Negative | Serum
Anti-Double-Stranded DNA (Anti-dsDNA) | IU/mL | Serum
Complement C3 | mg/dL, g/L | Serum
Complement C4 | mg/dL, g/L | Serum
Total Complement Activity (CH50) | U/mL | Serum
Alternative Complement Activity (AH50) | Assay-specific | Serum
Cytoplasmic ANCA (c-ANCA) | Titer, Positive/Negative | Serum
Perinuclear ANCA (p-ANCA) | Titer, Positive/Negative | Serum
Anti-Proteinase 3 (PR3-ANCA) | U/mL, IU/mL | Serum
Anti-Myeloperoxidase (MPO-ANCA) | U/mL, IU/mL | Serum
Anti-Glomerular Basement Membrane (Anti-GBM) | U/mL, AU/mL | Serum
Immunoglobulin A (IgA) | mg/dL, g/L | Serum
Immunoglobulin G (IgG) | mg/dL, g/L | Serum
Immunoglobulin M (IgM) | mg/dL, g/L | Serum
Anti-Smith Antibody | U/mL, Qualitative | Serum
Cryoglobulins | %, Qualitative | Serum
Rheumatoid Factor (RF) | IU/mL | Serum
Antistreptolysin O (ASO) | IU/mL | Serum
Anti-DNase B | U/mL | Serum
Anticardiolipin IgG | GPL Units, Assay-specific | Serum
Anticardiolipin IgM | MPL Units, Assay-specific | Serum
Anti-Beta-2 Glycoprotein I | U/mL, Assay-specific | Serum
Lupus Anticoagulant | Ratio, Qualitative | Citrated Plasma

INFLAMMATION AND INFECTION MARKERS
C-Reactive Protein (CRP) | mg/L, mg/dL | Serum/Plasma
High-Sensitivity CRP (hs-CRP) | mg/L | Serum/Plasma
Erythrocyte Sedimentation Rate (ESR) | mm/h | Whole Blood
Procalcitonin (PCT) | ng/mL | Serum/Plasma
Interleukin-6 (IL-6) | pg/mL | Serum/Plasma
Blood Culture | Organism Detected/No Growth | Whole Blood

VIRAL AND INFECTIOUS DISEASE SCREENING
Hepatitis B Surface Antigen (HBsAg) | Reactive/Non-reactive | Serum/Plasma
Hepatitis B Surface Antibody (Anti-HBs) | mIU/mL | Serum/Plasma
Hepatitis B Core Antibody (Anti-HBc) | Reactive/Non-reactive | Serum/Plasma
Hepatitis B Viral DNA (HBV DNA) | IU/mL | Serum/Plasma
Hepatitis C Antibody (Anti-HCV) | Reactive/Non-reactive | Serum/Plasma
Hepatitis C Viral RNA (HCV RNA) | IU/mL | Serum/Plasma
HIV 1 & 2 Antigen/Antibody | Reactive/Non-reactive | Serum/Plasma
HIV Viral Load | copies/mL | Plasma
Cytomegalovirus IgG (CMV IgG) | AU/mL, Qualitative | Serum
Cytomegalovirus IgM (CMV IgM) | AU/mL, Qualitative | Serum
Cytomegalovirus DNA (CMV DNA) | IU/mL, copies/mL | Plasma/Whole Blood
BK Virus DNA | copies/mL, IU/mL | Plasma/Urine
Epstein-Barr Virus DNA (EBV DNA) | copies/mL, IU/mL | Plasma/Whole Blood
Tuberculosis IGRA | IU/mL, Qualitative | Whole Blood

COAGULATION PROFILE
Prothrombin Time (PT) | seconds | Citrated Plasma
International Normalized Ratio (INR) | Ratio | Citrated Plasma
Activated Partial Thromboplastin Time (aPTT) | seconds | Citrated Plasma
Thrombin Time (TT) | seconds | Citrated Plasma
Fibrinogen | mg/dL, g/L | Citrated Plasma
D-Dimer | ng/mL FEU, mg/L FEU, ng/mL DDU | Citrated Plasma
Antithrombin III Activity | % | Citrated Plasma
Protein C Activity | % | Citrated Plasma
Protein S Activity | % | Citrated Plasma
Anti-Factor Xa Activity | IU/mL | Citrated Plasma

THYROID FUNCTION TESTS
Thyroid-Stimulating Hormone (TSH) | µIU/mL, mIU/L | Serum
Total Triiodothyronine (T3) | ng/dL, nmol/L | Serum
Total Thyroxine (T4) | µg/dL, nmol/L | Serum
Free T3 (FT3) | pg/mL, pmol/L | Serum
Free T4 (FT4) | ng/dL, pmol/L | Serum
Anti-Thyroid Peroxidase (Anti-TPO) | IU/mL | Serum

CARDIAC BIOMARKERS
B-Type Natriuretic Peptide (BNP) | pg/mL | Plasma
NT-proBNP | pg/mL | Serum/Plasma
Troponin I | ng/L, ng/mL | Serum/Plasma
Troponin T | ng/L, ng/mL | Serum/Plasma
High-Sensitivity Troponin I (hs-cTnI) | ng/L | Serum/Plasma
High-Sensitivity Troponin T (hs-cTnT) | ng/L | Serum/Plasma
Creatine Kinase (CK/CPK) | U/L | Serum
CK-MB Mass | ng/mL | Serum/Plasma

URINARY ELECTROLYTES AND METABOLIC TESTS
Urine Sodium | mmol/L, mEq/L | Spot Urine
Urine Potassium | mmol/L, mEq/L | Spot Urine
Urine Chloride | mmol/L, mEq/L | Spot Urine
Urine Calcium | mg/dL, mmol/L | Spot Urine
Urine Phosphorus | mg/dL, mmol/L | Spot Urine
Urine Magnesium | mg/dL, mmol/L | Spot Urine
Urine Urea | mg/dL, mmol/L | Spot Urine
Urine Uric Acid | mg/dL, mmol/L | Spot Urine
Urine Osmolality | mOsm/kg | Urine
Urine Ammonium | mmol/L | Urine
Urine Anion Gap | mmol/L | Calculated
Fractional Excretion of Sodium (FENa) | % | Urine + Serum
Fractional Excretion of Urea (FEUrea) | % | Urine + Serum
Fractional Excretion of Phosphate | % | Urine + Serum
Fractional Excretion of Magnesium | % | Urine + Serum
Urine Calcium-to-Creatinine Ratio | mg/mg, mmol/mmol | Spot Urine
24-Hour Urine Sodium | mmol/24h | 24-Hour Urine
24-Hour Urine Potassium | mmol/24h | 24-Hour Urine
24-Hour Urine Chloride | mmol/24h | 24-Hour Urine
24-Hour Urine Calcium | mg/24h, mmol/24h | 24-Hour Urine
24-Hour Urine Phosphorus | mg/24h, mmol/24h | 24-Hour Urine
24-Hour Urine Magnesium | mg/24h, mmol/24h | 24-Hour Urine
24-Hour Urine Uric Acid | mg/24h | 24-Hour Urine
24-Hour Urine Oxalate | mg/24h, mmol/24h | 24-Hour Urine
24-Hour Urine Citrate | mg/24h, mmol/24h | 24-Hour Urine
24-Hour Urine Cystine | mg/24h | 24-Hour Urine
24-Hour Urine Urea Nitrogen | g/24h | 24-Hour Urine
24-Hour Urine Volume | mL/24h, L/24h | 24-Hour Urine

MONOCLONAL PROTEIN INVESTIGATIONS
Serum Protein Electrophoresis (SPEP) | g/dL, % | Serum
Urine Protein Electrophoresis (UPEP) | mg/24h, % | Urine
Serum Immunofixation (SIFE) | Qualitative | Serum
Urine Immunofixation (UIFE) | Qualitative | Urine
Free Kappa Light Chains | mg/L | Serum
Free Lambda Light Chains | mg/L | Serum
Kappa/Lambda Ratio | Ratio | Calculated
Monoclonal Protein (M-Spike) | g/dL, g/L | Serum
Bence Jones Protein | Qualitative, mg/24h | Urine
Beta-2 Microglobulin | mg/L | Serum/Urine
Alpha-1 Microglobulin | mg/L, mg/g Creatinine | Urine

SPECIALIZED KIDNEY INJURY BIOMARKERS
Neutrophil Gelatinase-Associated Lipocalin (NGAL) | ng/mL | Urine/Plasma
Kidney Injury Molecule-1 (KIM-1) | ng/mL, pg/mL | Urine
N-Acetyl-Beta-D-Glucosaminidase (NAG) | U/L, U/g Creatinine | Urine
Liver-Type Fatty Acid Binding Protein (L-FABP) | ng/mL, µg/g Creatinine | Urine
Tissue Inhibitor of Metalloproteinases-2 (TIMP-2) | ng/mL | Urine
Insulin-Like Growth Factor Binding Protein 7 (IGFBP7) | ng/mL | Urine
TIMP-2 × IGFBP7 | (ng/mL)²/1000 | Urine

THERAPEUTIC DRUG MONITORING
Tacrolimus Trough Level | ng/mL | EDTA Whole Blood
Cyclosporine Level | ng/mL | EDTA Whole Blood
Sirolimus Level | ng/mL | EDTA Whole Blood
Everolimus Level | ng/mL | EDTA Whole Blood
Mycophenolic Acid (MPA) | µg/mL, mg/L | Plasma
Mycophenolic Acid AUC | mg·h/L | Calculated
Vancomycin Level | µg/mL, mg/L | Serum/Plasma
Gentamicin Level | µg/mL, mg/L | Serum/Plasma
Amikacin Level | µg/mL, mg/L | Serum/Plasma
Digoxin Level | ng/mL | Serum/Plasma
Lithium Level | mmol/L, mEq/L | Serum/Plasma
CD19 B-Cell Count | cells/µL, % | Whole Blood
CD20 B-Cell Count | cells/µL, % | Whole Blood

DIALYSIS PARAMETERS
Pre-Dialysis BUN | mg/dL | Serum
Post-Dialysis BUN | mg/dL | Serum
Urea Reduction Ratio (URR) | % | Calculated
Single-Pool Kt/V (spKt/V) | Unitless | Calculated
Equilibrated Kt/V (eKt/V) | Unitless | Calculated
Standard Kt/V (stdKt/V) | Unitless | Calculated
Normalized Protein Catabolic Rate (nPCR) | g/kg/day | Calculated
Residual Kidney Urea Clearance | mL/min | Timed Urine + Blood
Ultrafiltration Volume | mL, L | Dialysis Machine
Ultrafiltration Rate | mL/kg/h | Calculated
Interdialytic Weight Gain (IDWG) | kg, % | Body Measurement
Pre-Dialysis Weight | kg | Body Measurement
Post-Dialysis Weight | kg | Body Measurement
Dry Weight | kg | Clinical Assessment
Dialysate Sodium | mmol/L | Dialysis Fluid
Dialysate Potassium | mmol/L | Dialysis Fluid
Dialysate Calcium | mmol/L, mEq/L | Dialysis Fluid
Dialysate Bicarbonate | mmol/L | Dialysis Fluid
Peritoneal Dialysis Effluent WBC | cells/µL | PD Effluent
Peritoneal Dialysis Effluent Neutrophils | % | PD Effluent
Peritoneal Dialysis Effluent Culture | Qualitative | PD Effluent
Dialysate-to-Plasma Creatinine Ratio | Ratio | PD Effluent + Plasma

KIDNEY TRANSPLANT INVESTIGATIONS
Human Leukocyte Antigen Typing (HLA) | Allele Identification | Blood/DNA
Panel Reactive Antibody (PRA) | % | Serum
Calculated Panel Reactive Antibody (cPRA) | % | Calculated
Donor-Specific Antibodies (DSA) | MFI, Qualitative | Serum
CDC Crossmatch | Positive/Negative | Serum + Donor Cells
Flow Cytometry Crossmatch | Channel Shift, Qualitative | Serum + Donor Cells
Donor-Derived Cell-Free DNA (dd-cfDNA) | %, copies/mL | Plasma
BK Virus Viral Load | copies/mL, IU/mL | Plasma
CMV Viral Load | copies/mL, IU/mL | Plasma/Whole Blood

IMAGING AND DIAGNOSTIC INVESTIGATIONS
Ultrasound KUB | Structural Findings | Imaging
Kidney Length | cm, mm | Ultrasound
Kidney Width | cm, mm | Ultrasound
Kidney Volume | mL, cm³ | Imaging
Renal Cortical Thickness | mm | Ultrasound
Renal Parenchymal Thickness | mm | Ultrasound
Renal Cortical Echogenicity | Grade/Description | Ultrasound
Corticomedullary Differentiation | Preserved/Reduced | Ultrasound
Hydronephrosis | Grade | Imaging
Kidney Stone Size | mm, cm | Imaging
Kidney Cyst Size | mm, cm | Imaging
Post-Void Residual Volume (PVR) | mL | Ultrasound
Renal Doppler Ultrasound | Flow Findings | Imaging
Renal Resistive Index (RI) | Unitless | Doppler
Renal Artery Peak Systolic Velocity | cm/s | Doppler
CT KUB | Structural Findings | Imaging
MRI Kidney | Structural Findings | Imaging
DTPA Renal Scan | mL/min, Split Function % | Nuclear Imaging
MAG3 Renal Scan | Drainage, Split Function % | Nuclear Imaging
DMSA Renal Scan | Cortical Defects, Split Function % | Nuclear Imaging
Measured GFR (mGFR) | mL/min/1.73 m² | Exogenous Marker Clearance
DEXA Bone Density | g/cm², T-Score, Z-Score | Imaging
Kidney Biopsy | Histopathological Findings | Renal Tissue
Genetic Kidney Disease Panel | Genetic Variants | Blood/Saliva

KIDNEY BIOPSY PARAMETERS
Total Glomeruli | Count | Renal Tissue
Globally Sclerosed Glomeruli | Count, % | Renal Tissue
Segmental Glomerulosclerosis | Count, % | Renal Tissue
Cellular Crescents | Count, % | Renal Tissue
Fibrocellular Crescents | Count, % | Renal Tissue
Fibrous Crescents | Count, % | Renal Tissue
Interstitial Fibrosis | % | Renal Tissue
Tubular Atrophy | % | Renal Tissue
Interstitial Fibrosis and Tubular Atrophy (IFTA) | %, Grade | Renal Tissue
Mesangial Hypercellularity | Grade/Description | Renal Tissue
Endocapillary Hypercellularity | Grade/Description | Renal Tissue
Arteriolar Hyalinosis | Grade | Renal Tissue
IgG Deposition | 0 to 3+, Pattern | Renal Tissue
IgA Deposition | 0 to 3+, Pattern | Renal Tissue
IgM Deposition | 0 to 3+, Pattern | Renal Tissue
C3 Deposition | 0 to 3+, Pattern | Renal Tissue
C1q Deposition | 0 to 3+, Pattern | Renal Tissue
Kappa Deposition | Intensity/Pattern | Renal Tissue
Lambda Deposition | Intensity/Pattern | Renal Tissue
PLA2R Tissue Staining | Positive/Negative | Renal Tissue
THSD7A Tissue Staining | Positive/Negative | Renal Tissue
Congo Red Staining | Positive/Negative | Renal Tissue
Glomerular Basement Membrane Thickness | nm | Renal Tissue
Podocyte Foot Process Effacement | %, Description | Renal Tissue
Electron-Dense Deposits | Location/Description | Renal Tissue
Oxford MEST-C Score | Component Scores | Renal Tissue
Lupus Nephritis Classification | Class I-VI | Renal Tissue
Lupus Nephritis Activity Index | Score | Renal Tissue
Lupus Nephritis Chronicity Index | Score | Renal Tissue
Banff Classification | Component Scores/Diagnosis | Transplant Renal Tissue

VITALS AND DAILY HEALTH MONITORING
Systolic Blood Pressure | mmHg | Body Measurement
Diastolic Blood Pressure | mmHg | Body Measurement
Mean Arterial Pressure (MAP) | mmHg | Calculated
Pulse Pressure | mmHg | Calculated
Heart Rate | bpm | Body Measurement
Respiratory Rate | breaths/min | Body Measurement
Oxygen Saturation (SpO2) | % | Pulse Oximeter
Body Temperature | °C, °F | Body Measurement
Body Weight | kg, lb | Body Measurement
Height | cm, m | Body Measurement
Body Mass Index (BMI) | kg/m² | Calculated
Body Surface Area (BSA) | m² | Calculated
Daily Weight Change | kg | Calculated
Daily Fluid Intake | mL/day | Patient Log
Daily Urine Output | mL/day | Patient Log
Hourly Urine Output | mL/kg/h | Calculated
Urination Frequency | Count/day | Patient Log
Nocturia Frequency | Count/night | Patient Log
Net Fluid Balance | mL/day | Calculated
Edema/Swelling | Grade 0-4+, Location | Clinical Assessment
Daily Sodium Intake | mg/day | Dietary Log
Daily Potassium Intake | mg/day | Dietary Log
Daily Phosphorus Intake | mg/day | Dietary Log
Daily Protein Intake | g/day, g/kg/day | Dietary Log
Daily Calorie Intake | kcal/day | Dietary Log
Capillary Blood Glucose | mg/dL, mmol/L | Capillary Whole Blood`;

export const labResultCatalog = catalog.split('\n\n').flatMap((panel) => {
  const [category, ...rows] = panel.split('\n');
  return rows.map((row) => {
    const [name, reporting, source] = row.split(' | ');
    return {
      name,
      category,
      reporting: reporting.split(', '),
      specimens:
        source === 'Arterial/Venous Whole Blood'
          ? ['Arterial Whole Blood', 'Venous Whole Blood']
          : source.split('/'),
    };
  });
});

export const labSpecimenOptions = [
  ...new Set(['Blood', ...labResultCatalog.flatMap(({ specimens }) => specimens)]),
].sort((a, b) => a.localeCompare(b));

const catalogNamesByAlias: Readonly<Record<string, string>> = {
  creatinine: 'Serum Creatinine',
  egfr: 'Estimated Glomerular Filtration Rate (eGFR)',
  bun: 'Blood Urea Nitrogen (BUN)',
  urea: 'Blood Urea',
  sodium: 'Sodium (Na)',
  potassium: 'Potassium (K)',
  hemoglobin: 'Hemoglobin (Hb)',
  'urine albumin-to-creatinine ratio': 'Urine Albumin-to-Creatinine Ratio (UACR/ACR)',
  'urine albumin/creatinine ratio (uacr)': 'Urine Albumin-to-Creatinine Ratio (UACR/ACR)',
  'urine protein/creatinine ratio (upcr)': 'Urine Protein-to-Creatinine Ratio (UPCR/PCR)',
};

const nonUnitFormats = new Set([
  '0 to 3+',
  '1+ to 4+',
  'Allele Identification',
  'Assay-specific',
  'Categorical',
  'Channel Shift',
  'Class I-VI',
  'Component Scores',
  'Component Scores/Diagnosis',
  'Cortical Defects',
  'Description',
  'Drainage',
  'Flow Findings',
  'Genetic Variants',
  'Grade',
  'Grade 0-4+',
  'Grade/Description',
  'Histopathological Findings',
  'Intensity/Pattern',
  'Location',
  'Location/Description',
  'Morphological Findings',
  'Negative',
  'Organism Detected/No Growth',
  'Pattern',
  'Positive/Negative',
  'Present/Absent',
  'Preserved/Reduced',
  'Qualitative',
  'Reactive/Non-reactive',
  'S/I/R',
  'Semi-quantitative',
  'Structural Findings',
  'Titer',
  'Trace',
  'Type/Quantity',
  'Unitless',
]);

export function labResultSuggestions(marker: string) {
  const name = marker.trim().toLowerCase();
  const alias = Object.hasOwn(catalogNamesByAlias, name)
    ? catalogNamesByAlias[name].toLowerCase()
    : undefined;
  const matches = labResultCatalog.filter((entry) => {
    const entryName = entry.name.toLowerCase();
    return entryName === (alias ?? name);
  });
  return {
    units: [...new Set(matches.flatMap((entry) => entry.reporting))].filter(
      (label) => !nonUnitFormats.has(label),
    ),
    specimens: [...new Set(matches.flatMap((entry) => entry.specimens))],
  };
}
