-- Explicit migration only. Existing chunks require the opt-in local rebuild command.
CREATE VIRTUAL TABLE knowledge_chunks_fts USING fts5(retrieval_text);
--> statement-breakpoint
CREATE TRIGGER knowledge_chunks_fts_insert AFTER INSERT ON knowledge_chunks BEGIN
 INSERT INTO knowledge_chunks_fts(rowid,retrieval_text) VALUES(new.rowid,new.retrieval_text);
END;
--> statement-breakpoint
CREATE TRIGGER knowledge_chunks_fts_delete AFTER DELETE ON knowledge_chunks BEGIN
 DELETE FROM knowledge_chunks_fts WHERE rowid=old.rowid;
END;
--> statement-breakpoint
CREATE TRIGGER knowledge_chunks_fts_update AFTER UPDATE OF retrieval_text ON knowledge_chunks BEGIN
 DELETE FROM knowledge_chunks_fts WHERE rowid=old.rowid;
 INSERT INTO knowledge_chunks_fts(rowid,retrieval_text) VALUES(new.rowid,new.retrieval_text);
END;
