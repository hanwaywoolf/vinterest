-- A person's Vinny coaching and voice settings are theirs alone. 0013 let a manager read every document a person
-- keeps at the restaurant; the app only ever used their progress and briefing acceptances (readiness, the register),
-- but the Vinny document holds how they sounded at the table (pace, fillers, hedges), which is private to them
-- (docs/business.md "Vinny's voice at the table"). Managers now read progress and acks only.
drop policy "managers read progress" on public.team_person_docs;
create policy "managers read progress" on public.team_person_docs for select to authenticated
  using (doc_key in ('progress', 'acks') and public.team_is_manager(site_id));
