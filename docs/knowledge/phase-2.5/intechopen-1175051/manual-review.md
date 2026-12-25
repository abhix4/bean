# Candidate questions and passages for manual review

IntechOpen 1175051; DOI 10.5772/intechopen.1005083. Kogila Supramanian, Mahendran Sekar and Nor Safwan Hadi Nor Afendi (2024), CC BY 3.0. Extracted formatting differs from the original.

These are 24 candidate questions, not clinician-validated ground truth. The implementation agent checked extraction spans and rendered pages. Independent human adjudication, alternative relevant passages and clinical/source accuracy remain pending. Neither a matching quote nor successful retrieval establishes medical correctness.

All configurations were frozen before the development retrieval run; held-out questions have disjoint passage IDs and are not used for tuning.

## development-glucose-albumin

Split: **development**

How does this chapter connect high blood sugar to albumin appearing in urine?

- [ ] Question and relevant passage accepted by human reviewer
- [ ] Missing alternatives / qualifiers checked
- [ ] Source clinical accuracy reviewed where necessary

Passage `glucose-albumin`, physical/printed page **2**; relevance grade 1.

```text
The kidney's filtering units are filled with tiny blood vessels. High blood sugar levels can cause these vessels to narrow and clog over time. When there is insufficient blood, the kidneys suffer damage, and albumin passes through these filters and ends up in the urine, where it should not be.
```

Reviewer / decision / corrections: **pending**.

## development-gfr-table

Split: **development**

According to Table 1, what GFR ranges distinguish CKD stages 3a and 3b, and what units apply?

- [ ] Question and relevant passage accepted by human reviewer
- [ ] Missing alternatives / qualifiers checked
- [ ] Source clinical accuracy reviewed where necessary

Passage `gfr-table`, physical/printed page **2**; relevance grade 1.

```text
Table 1.

| Stage   | Description                           | GFR (mL/min/1.73m 2 )   |
|---------|---------------------------------------|-------------------------|
| 1       | Kidney damage with normal or high GFR | >90                     |
| 2       | Mild decrease in GFR                  | 60-89                   |
| 3a      | Mild-to-moderate decrease in GFR      | 45-59                   |
| 3b      | Moderate to deVere decrease in GFR    | 30-44                   |
| 4       | Severely decrease GFR                 | 15-29                   |
| 5       | Kidney failure                        | <15 or dialysis         |
```

Reviewer / decision / corrections: **pending**.

## held-out-albumin-table

Split: **held-out**

In Table 2, what albumin excretion and albumin-creatinine ratio ranges define A2, including units?

- [ ] Question and relevant passage accepted by human reviewer
- [ ] Missing alternatives / qualifiers checked
- [ ] Source clinical accuracy reviewed where necessary

Passage `albumin-table`, physical/printed page **2**; relevance grade 1.

```text
Table 2.

| Category   | Albumin excretion rate (mg/24 h)   | Albumin: creatinine ratio (mg/mmol)   | Terms                      |
|------------|------------------------------------|---------------------------------------|----------------------------|
| A1         | <30                                | <3                                    | Normal to mildly increased |
| A2         | 30-300                             | 3-30                                  | Moderately increased       |
| A3         | >300                               | >30                                   | Severely increased         |
```

Reviewer / decision / corrections: **pending**.

## development-hypertension-cycle

Split: **development**

How does the chapter describe the feedback cycle between damaged kidney blood vessels and high blood pressure?

- [ ] Question and relevant passage accepted by human reviewer
- [ ] Missing alternatives / qualifiers checked
- [ ] Source clinical accuracy reviewed where necessary

Passage `hypertension-cycle`, physical/printed page **3**; relevance grade 1.

```text
High blood pressure can constrict and narrow blood vessels, causing them to become damaged and weak throughout the body, including the kidneys. Blood flow is reduced due to the narrowing. If the blood vessels in your kidneys are damaged, they may no longer function properly. When this occurs, kidneys are unable to remove all waste and excess fluid from body. Extra fluid in the blood vessels can raise blood pressure even higher, starting a dangerous cycle that can lead to kidney failure.
```

Context to preserve: `If the blood vessels`.

Reviewer / decision / corrections: **pending**.

## held-out-tin-distinction

Split: **held-out**

What different mechanisms lower GFR in acute versus chronic tubulointerstitial nephritis, according to the chapter?

- [ ] Question and relevant passage accepted by human reviewer
- [ ] Missing alternatives / qualifiers checked
- [ ] Source clinical accuracy reviewed where necessary

Passage `tin-distinction`, physical/printed page **3**; relevance grade 1.

```text
GFR is reduced in acute TIN due to interstitial edema, lymphocyte and plasma cell infiltration, and poor tubular function. The decrease in GFR in chronic TIN is caused by fibrosis of the interstitium rather than edema. If prolonged, acute interstitial inflammatory reactions can lead to accumulation of extracellular matrix that causes irreversible impairment of renal function with interstitial fibrosis and tubular atrophy.
```

Context to preserve: `If prolonged`.

Reviewer / decision / corrections: **pending**.

## development-myeloma

Split: **development**

Which renal findings are described in myeloma, including the occasional tubular abnormalities?

- [ ] Question and relevant passage accepted by human reviewer
- [ ] Missing alternatives / qualifiers checked
- [ ] Source clinical accuracy reviewed where necessary

Passage `myeloma`, physical/printed page **4**; relevance grade 1.

```text
Renal disease in myeloma is typically characterized by renal insufficiency and proteinuria. Patients with myeloma may occasionally present with renal tubular dysfunction, including acidification and concentration defects and, in rare cases, the Fanconi syndrome.
```

Context to preserve: `may occasionally`.

Reviewer / decision / corrections: **pending**.

## held-out-diabetes-condition

Split: **held-out**

Which condition qualifies the glucose-control statement in the stage 1 discussion?

- [ ] Question and relevant passage accepted by human reviewer
- [ ] Missing alternatives / qualifiers checked
- [ ] Source clinical accuracy reviewed where necessary

Passage `diabetes-condition`, physical/printed page **5**; relevance grade 1.

```text
If patients are known case of diabetes, they should have good control of their glucose [10].
```

Context to preserve: `If patients`.

Reviewer / decision / corrections: **pending**.

## development-stage3-ranges

Split: **development**

What GFR ranges does the stage 3 paragraph associate with 3a and 3b?

- [ ] Question and relevant passage accepted by human reviewer
- [ ] Missing alternatives / qualifiers checked
- [ ] Source clinical accuracy reviewed where necessary

Passage `stage3-ranges`, physical/printed page **6**; relevance grade 1.

```text
At this stage, the patient will have symptoms that indicate enough damage to start producing symptoms. This happens when 15% of the function of normal ­kidney remains is attained. Stage 3 can be categorized into 3a and 3b. Stage 3a is kidney function having mild-to-moderate function loss with GFR 45-59 mL/ min, whereas 3b is moderate-to-severe loss of kidney function with GFR 30-44 mL/min. At this point, a CKD patient may have developed anemia and renal osteodystrophy [11].
```

Context to preserve: `may have developed`.

Reviewer / decision / corrections: **pending**.

## held-out-stage4-electrolytes

Split: **held-out**

Which two electrolyte abnormalities are linked to cardiac dysrhythmia in the stage 4 paragraph?

- [ ] Question and relevant passage accepted by human reviewer
- [ ] Missing alternatives / qualifiers checked
- [ ] Source clinical accuracy reviewed where necessary

Passage `stage4-electrolytes`, physical/printed page **7**; relevance grade 1.

```text
Also, there will be hyperkalemia and hyperphosphatemia that leads to cardiac dysrhythmia.
```

Reviewer / decision / corrections: **pending**.

## development-complications-table

Split: **development**

Which respiratory and cardiovascular complications appear in Table 3?

- [ ] Question and relevant passage accepted by human reviewer
- [ ] Missing alternatives / qualifiers checked
- [ ] Source clinical accuracy reviewed where necessary

Passage `complications-table`, physical/printed page **7**; relevance grade 1.

```text
Table 3. Complication of CKD on multiple systems in body.

| System                  | Complication                                                                                                                               |
|-------------------------|--------------------------------------------------------------------------------------------------------------------------------------------|
| Central nervous system  | Difficulty concentrating, mood swing, seizure, depression, uremic encephalopathy, and coma.                                                |
| Circulatory blood       | Anemia, fluid and electrolyte imbalance, edema, metabolic acidosis, hyperkalemia, hyperphosphatemia, hypocalcemia, and bleeding tendency.  |
| Cardiovascular system   | Hypertension, cardiac dysrhythmia, left ventricular hypertrophy, tachycardia, and hypervolemia.                                            |
| Respiratory system      | Pulmonary edema, difficulty in breathing due to excess fluid, Kussmaul respiration due to metabolic acidosis.                              |
| Gastrointestinal system | Gastrointestinal bleeding, nausea and vomiting, loss of appetite due to uremia, metallic taste in the mouth, hiccup, and uremic halitosis. |
| Integumentary system    | Uremic frost, pruritus, bruises, and pallor with edema.                                                                                    |
| Musculoskeletal system  | Mineral bone disease or osteodystrophy.                                                                                                    |
| Endocrine system        | Hyperparathyroidism.                                                                                                                       |
| Immune system           | High risk for immune suppression and infection.                                                                                            |
```

Reviewer / decision / corrections: **pending**.

## held-out-mra-risk

Split: **held-out**

What hyperkalemia caveat accompanies the stated benefit of classic MR antagonists in heart failure with reduced EF?

- [ ] Question and relevant passage accepted by human reviewer
- [ ] Missing alternatives / qualifiers checked
- [ ] Source clinical accuracy reviewed where necessary

Passage `mra-risk`, physical/printed page **8**; relevance grade 1.

```text
Despite a rise in hyperkalemia, classic mineralocorticoid receptor (MR) antagonists have been beneficial in reducing cardiovascular events and death in individuals with heart failure and reduced ejection fraction (EF).
```

Context to preserve: `Despite a rise in hyperkalemia`.

Reviewer / decision / corrections: **pending**.

## development-ptf-uncertainty

Split: **development**

Does the chapter regard PTF renal-outcome benefit on top of proven treatments as established, or say more trials are needed?

- [ ] Question and relevant passage accepted by human reviewer
- [ ] Missing alternatives / qualifiers checked
- [ ] Source clinical accuracy reviewed where necessary

Passage `ptf-uncertainty`, physical/printed page **9**; relevance grade 1.

```text
To find out if PTF might improve renal outcomes in individuals undergoing proven-effective treatments, more clinical trials are required.
```

Context to preserve: `more clinical trials are required`.

Reviewer / decision / corrections: **pending**.

## held-out-sglt2-mechanism

Split: **held-out**

According to the chapter, how do SGLT2 inhibitors cause glucose to leave through urine?

- [ ] Question and relevant passage accepted by human reviewer
- [ ] Missing alternatives / qualifiers checked
- [ ] Source clinical accuracy reviewed where necessary

Passage `sglt2-mechanism`, physical/printed page **10**; relevance grade 1.

```text
SGLT2 inhibitors are glucose-lowering medications that decrease the renal filtrate's ability to absorb glucose, hence eliminating excess glucose through a glucosuric action [38].
```

Reviewer / decision / corrections: **pending**.

## development-herb-animal-model

Split: **development**

Were the cited effects of Astragalus and Angelica studied in people or in an animal model?

- [ ] Question and relevant passage accepted by human reviewer
- [ ] Missing alternatives / qualifiers checked
- [ ] Source clinical accuracy reviewed where necessary

Passage `herb-animal-model`, physical/printed page **11**; relevance grade 1.

```text
A decoction of the roots of two Chinese herbs, Astragalus membranaceus and Angelica sinensis, has exhibited antifibrotic effects in rats with chronic kidney disorders and improved renal blood flow in rats with acute ischemic renal injury [45].
```

Context to preserve: `in rats`.

Reviewer / decision / corrections: **pending**.

## held-out-herb-safety

Split: **held-out**

What caution does the chapter give about natural extracts, toxic compounds and chronic organ dysfunction?

- [ ] Question and relevant passage accepted by human reviewer
- [ ] Missing alternatives / qualifiers checked
- [ ] Source clinical accuracy reviewed where necessary

Passage `herb-safety`, physical/printed page **12**; relevance grade 1.

```text
There is no disagreement that natural products represent a significant untapped source of novel CKD therapy. Clinical and preclinical trials of plant extracts have occasionally shown benefits; however, some research has also shown that plant extracts can cause chronic organ dysfunction when administered over time due to the presence of toxic compounds. Natural products are frequently regarded as safer than standard drugs, and many of our current medications are developed from herbs. Nonetheless, several researchers are concerned about their safe use.
```

Context to preserve: `however`.

Reviewer / decision / corrections: **pending**.

## development-rrt-modalities

Split: **development**

Which three RRT modalities are named, and what qualifies the choice between them?

- [ ] Question and relevant passage accepted by human reviewer
- [ ] Missing alternatives / qualifiers checked
- [ ] Source clinical accuracy reviewed where necessary

Passage `rrt-modalities`, physical/printed page **12**; relevance grade 1.

```text
The three modalities of RRT are hemodialysis, peritoneal dialysis, and kidney transplantation. The choice of treatment is the patient's preference and according to their condition.
```

Context to preserve: `according to their condition`.

Reviewer / decision / corrections: **pending**.

## held-out-pd-involvement

Split: **held-out**

What flexibility advantages and patient-involvement caveat does the chapter describe for peritoneal dialysis?

- [ ] Question and relevant passage accepted by human reviewer
- [ ] Missing alternatives / qualifiers checked
- [ ] Source clinical accuracy reviewed where necessary

Passage `pd-involvement`, physical/printed page **13**; relevance grade 1.

```text
Peritoneal dialysis is a more suggested procedure for patients than hemodialysis due to less physiological stress, does not require vascular access, and can be done at home, and the patients have more flexibility. Although this is the most suggested procedure, it still needs more patient involvement than in-center hemodialysis.
```

Context to preserve: `Although`.

Reviewer / decision / corrections: **pending**.

## development-capd-adult

Split: **development**

In the CAPD description, which population qualifies the stated dialysate volume and exchange-frequency figures? Report the chapter values and units.

- [ ] Question and relevant passage accepted by human reviewer
- [ ] Missing alternatives / qualifiers checked
- [ ] Source clinical accuracy reviewed where necessary

Passage `capd-adult`, physical/printed page **13**; relevance grade 1.

```text
Continuous ambulatory peritoneal dialysis (CAPD) that does not require a machine for exchange. For an adult, approximately 2 to 3 L of dialysate can be used four to five times per day. Dialysate is a glucose solution for the process of osmosis.
```

Context to preserve: `For an adult`.

Reviewer / decision / corrections: **pending**.

## held-out-peritonitis

Split: **held-out**

Why does the chapter emphasize aseptic-technique training for peritoneal dialysis, and what complication is named?

- [ ] Question and relevant passage accepted by human reviewer
- [ ] Missing alternatives / qualifiers checked
- [ ] Source clinical accuracy reviewed where necessary

Passage `peritonitis`, physical/printed page **14**; relevance grade 1.

```text
Although peritoneal dialysis is a recommended procedure, it still can be a failure for patients if an aseptic technique is not applied. Therefore, all the patients with peritoneal dialysis will be given training and health education to maintain the aseptic technique and adhere to the procedure without the main complication, which is peritonitis [62].
```

Context to preserve: `if an aseptic technique is not applied`.

Reviewer / decision / corrections: **pending**.

## held-out-donor-types

Split: **held-out**

What three categories of kidney donor does this chapter list?

- [ ] Question and relevant passage accepted by human reviewer
- [ ] Missing alternatives / qualifiers checked
- [ ] Source clinical accuracy reviewed where necessary

Passage `donor-types`, physical/printed page **14**; relevance grade 1.

```text
There are three types of kidney donors: living-related donor, living nonrelated donor, and cadaveric donor [64].
```

Reviewer / decision / corrections: **pending**.

## development-activity-limits

Split: **development**

What limits does the chapter put on physical activity for a person living with CKD?

- [ ] Question and relevant passage accepted by human reviewer
- [ ] Missing alternatives / qualifiers checked
- [ ] Source clinical accuracy reviewed where necessary

Passage `activity-limits`, physical/printed page **15**; relevance grade 1.

```text
Physical activity is needed, and it should be within the patients' capabilities. Exercise can improve cardiovascular health, muscle strength, and overall well-being. Recommend activities such as walking, swimming, or light resistance training, considering the individual's fitness and any physical limitations.
```

Context to preserve: `within the patients' capabilities`.

Reviewer / decision / corrections: **pending**.

## held-out-palliative-eligibility

Split: **held-out**

For which CKD population does the chapter discuss palliative care and hospice, and with what focus?

- [ ] Question and relevant passage accepted by human reviewer
- [ ] Missing alternatives / qualifiers checked
- [ ] Source clinical accuracy reviewed where necessary

Passage `palliative-eligibility`, physical/printed page **16**; relevance grade 1.

```text
Palliative care and hospice service can be considered for patients with advanced CKD, focusing on symptom management, pain relief, and improving the quality of life. These services provide comprehensive support for patients and their families during the end-of-life stage.
```

Context to preserve: `advanced CKD`.

Reviewer / decision / corrections: **pending**.

## development-related-rrt-capd

Split: **development**

Which renal replacement modalities does the chapter name, and what adult-specific CAPD volume and frequency does it describe?

- [ ] Question and relevant passage accepted by human reviewer
- [ ] Missing alternatives / qualifiers checked
- [ ] Source clinical accuracy reviewed where necessary

Passage `rrt-modalities`, physical/printed page **12**; relevance grade 1.

```text
The three modalities of RRT are hemodialysis, peritoneal dialysis, and kidney transplantation. The choice of treatment is the patient's preference and according to their condition.
```

Context to preserve: `according to their condition`.

Passage `capd-adult`, physical/printed page **13**; relevance grade 1.

```text
Continuous ambulatory peritoneal dialysis (CAPD) that does not require a machine for exchange. For an adult, approximately 2 to 3 L of dialysate can be used four to five times per day. Dialysate is a glucose solution for the process of osmosis.
```

Context to preserve: `For an adult`.

Reviewer / decision / corrections: **pending**.

## held-out-related-safety

Split: **held-out**

What separate cautions does the chapter mention for classic MR antagonists and for long-term use of natural plant extracts?

- [ ] Question and relevant passage accepted by human reviewer
- [ ] Missing alternatives / qualifiers checked
- [ ] Source clinical accuracy reviewed where necessary

Passage `mra-risk`, physical/printed page **8**; relevance grade 1.

```text
Despite a rise in hyperkalemia, classic mineralocorticoid receptor (MR) antagonists have been beneficial in reducing cardiovascular events and death in individuals with heart failure and reduced ejection fraction (EF).
```

Context to preserve: `Despite a rise in hyperkalemia`.

Passage `herb-safety`, physical/printed page **12**; relevance grade 1.

```text
There is no disagreement that natural products represent a significant untapped source of novel CKD therapy. Clinical and preclinical trials of plant extracts have occasionally shown benefits; however, some research has also shown that plant extracts can cause chronic organ dysfunction when administered over time due to the presence of toxic compounds. Natural products are frequently regarded as safer than standard drugs, and many of our current medications are developed from herbs. Nonetheless, several researchers are concerned about their safe use.
```

Context to preserve: `however`.

Reviewer / decision / corrections: **pending**.
