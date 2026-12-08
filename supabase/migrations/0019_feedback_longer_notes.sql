-- A note left as feedback (Agency's right click, and the internal page's answers) could hold 6,000 characters, which
-- Martin ran into when answering a question at length. It now holds 40,000.
alter table public.agency_feedback drop constraint if exists agency_feedback_note_check;
alter table public.agency_feedback add constraint agency_feedback_note_check check (char_length(note) between 1 and 40000);
