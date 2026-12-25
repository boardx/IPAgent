-- Simulated receipts exercise two date-specific exceptions and preserve opt-outs.
UPDATE ops_prospects SET status='unsuitable',cohort='excluded',reason='website_terms',updated=unixepoch()
 WHERE domain='fixture-17.example' AND status IN ('ready','unsuitable') AND reply='none';
UPDATE ops_prospects SET status='confirmed',day='2026-12-24',reason='form_receipt',updated=unixepoch()
 WHERE domain='fixture-16.example' AND cohort='us' AND status='ready' AND reply='none';
INSERT OR IGNORE INTO ops_prospects(domain,cohort,status,day,reason)
 VALUES('fixture-19.example','us','confirmed','2026-12-24','form_receipt');
-- The remaining capacity is owned by a separate, invitation-only email task.
-- Do not infer email counts or delivery from the website form ledger.
UPDATE ops_prospects SET status='blocked',reason='forms_paused',updated=unixepoch()
 WHERE cohort='us' AND status='ready' AND domain IN ('fixture-15.example','fixture-18.example') AND reply='none';
