CREATE INDEX `prescriptions_owner_document_date` ON `prescriptions` (`user_id`,`document_id`,`created_at`,`id`);--> statement-breakpoint
-- Older report uploads created these rows lazily on the next document read.
INSERT INTO medical_documents (id,user_id,document_type,type_confirmed,created_at,updated_at)
SELECT r.id,r.user_id,'laboratory_report',1,r.created_at,r.updated_at
FROM medical_reports r WHERE NOT EXISTS (SELECT 1 FROM medical_documents d WHERE d.id=r.id);
