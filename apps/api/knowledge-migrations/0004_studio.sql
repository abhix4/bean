CREATE TABLE knowledge_admin_audit (
 id TEXT PRIMARY KEY, actor TEXT NOT NULL, action TEXT NOT NULL,
 resource TEXT NOT NULL, details_json TEXT NOT NULL, created_at TEXT NOT NULL
);
--> statement-breakpoint
CREATE INDEX knowledge_audit_time ON knowledge_admin_audit(created_at);
--> statement-breakpoint
CREATE TABLE knowledge_datasets (
 id TEXT PRIMARY KEY, name TEXT NOT NULL, version TEXT NOT NULL,
 body_json TEXT NOT NULL, created_by TEXT NOT NULL, created_at TEXT NOT NULL,
 UNIQUE(name,version)
);
--> statement-breakpoint
CREATE TABLE knowledge_eval_runs (
 id TEXT PRIMARY KEY, dataset_id TEXT NOT NULL REFERENCES knowledge_datasets(id),
 split TEXT NOT NULL, config_json TEXT NOT NULL, report_json TEXT NOT NULL,
 created_by TEXT NOT NULL, created_at TEXT NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX knowledge_eval_held_out_once ON knowledge_eval_runs(dataset_id) WHERE split='held-out';
