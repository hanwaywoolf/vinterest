-- What each person signed in to Agency has seen of Vinny's walkthroughs (seller-tour.js): a sixth kind of agency_notes
-- row, one per username (agency 'all', key the username), holding the last release they were walked through and the
-- newest note of someone else's they have looked at. Written only by the Worker, for the person signed in.
alter table public.agency_notes drop constraint agency_notes_kind_check;
alter table public.agency_notes add constraint agency_notes_kind_check check (kind in ('story', 'position', 'acclaim', 'priority', 'cost', 'seen'));
