-- History lists filter by user_id and sort by created_at; the retention job
-- deletes by created_at; collection tables are looked up/deleted by analysis_id.
CREATE INDEX IF NOT EXISTS idx_analysis_user_created ON analysis (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_analysis_created ON analysis (created_at);
CREATE INDEX IF NOT EXISTS idx_execution_history_user_created ON execution_history (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_execution_history_created ON execution_history (created_at);
CREATE INDEX IF NOT EXISTS idx_analysis_bugs_analysis_id ON analysis_bugs (analysis_id);
CREATE INDEX IF NOT EXISTS idx_analysis_edge_cases_analysis_id ON analysis_edge_cases (analysis_id);
CREATE INDEX IF NOT EXISTS idx_analysis_learning_tips_analysis_id ON analysis_learning_tips (analysis_id);
