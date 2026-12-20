ALTER TABLE `lab_results` ADD `source_medical_date` text;
--> statement-breakpoint
UPDATE lab_results SET source_medical_date=(SELECT substr(coalesce(json_extract(e.corrections_json,'$.measurementDate'),e.measurement_date),1,10) FROM report_extractions e WHERE e.id=lab_results.report_extraction_id AND e.user_id=lab_results.user_id) WHERE report_extraction_id IS NOT NULL;
