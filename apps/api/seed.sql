-- Synthetic demo data only. Re-running does not duplicate entries.
INSERT OR IGNORE INTO users (id,name,timezone,created_at,updated_at) VALUES ('demo','Alex','Asia/Kolkata',strftime('%Y-%m-%dT%H:%M:%fZ','now'),strftime('%Y-%m-%dT%H:%M:%fZ','now'));
INSERT OR IGNORE INTO health_profiles (id,user_id,preferred_language,updated_at) VALUES ('demo','demo','English',strftime('%Y-%m-%dT%H:%M:%fZ','now'));
INSERT OR IGNORE INTO fluid_logs (id,user_id,amount_ml,fluid_type,measured_at,created_at,idempotency_key) VALUES ('seed-fluid-1','demo',250,'Water',strftime('%Y-%m-%dT%H:%M:%fZ','now','-4 hours'),strftime('%Y-%m-%dT%H:%M:%fZ','now'),'seed-fluid-1');
INSERT OR IGNORE INTO fluid_logs (id,user_id,amount_ml,fluid_type,measured_at,created_at,idempotency_key) VALUES ('seed-fluid-2','demo',200,'Tea',strftime('%Y-%m-%dT%H:%M:%fZ','now','-2 hours'),strftime('%Y-%m-%dT%H:%M:%fZ','now'),'seed-fluid-2');
INSERT OR IGNORE INTO fluid_logs (id,user_id,amount_ml,fluid_type,measured_at,created_at,idempotency_key) VALUES ('seed-fluid-3','demo',250,'Water',strftime('%Y-%m-%dT%H:%M:%fZ','now','-1 hours'),strftime('%Y-%m-%dT%H:%M:%fZ','now'),'seed-fluid-3');
INSERT OR IGNORE INTO urine_logs (id,user_id,volume_ml,notes,measured_at,created_at,idempotency_key) VALUES ('seed-urine-1','demo',NULL,'Synthetic example',strftime('%Y-%m-%dT%H:%M:%fZ','now','-2 hours'),strftime('%Y-%m-%dT%H:%M:%fZ','now'),'seed-urine-1');
INSERT OR IGNORE INTO blood_pressure_logs (id,user_id,systolic,diastolic,measured_at,created_at,idempotency_key) VALUES ('seed-bp','demo',118,76,strftime('%Y-%m-%dT%H:%M:%fZ','now','-3 hours'),strftime('%Y-%m-%dT%H:%M:%fZ','now'),'seed-bp');
INSERT OR IGNORE INTO lab_results (id,user_id,marker,value,unit,measured_at,notes,created_at,idempotency_key) VALUES ('seed-lab','demo','Creatinine',1.1,'mg/dL',strftime('%Y-%m-%dT%H:%M:%fZ','now','-2 days'),'Synthetic example',strftime('%Y-%m-%dT%H:%M:%fZ','now'),'seed-lab');
INSERT OR IGNORE INTO lab_results (id,user_id,marker,value,unit,measured_at,notes,created_at,idempotency_key) VALUES ('seed-egfr','demo','eGFR',82,'mL/min/1.73m²',strftime('%Y-%m-%dT%H:%M:%fZ','now','-2 days'),'Synthetic example',strftime('%Y-%m-%dT%H:%M:%fZ','now'),'seed-egfr');

-- Repair seed rows from earlier local previews only.
UPDATE lab_results SET measured_at=notes,notes='Synthetic example' WHERE user_id='demo' AND id IN ('seed-lab','seed-egfr') AND measured_at='Synthetic example';
