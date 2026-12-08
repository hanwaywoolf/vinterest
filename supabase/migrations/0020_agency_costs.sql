-- What each prospect has cost Vinterest to run (seller-costs.js): a fifth kind of agency_notes row, one per prospect and
-- device (agency 'all', key '<prospect id>@<device id>'), so a prospect's cost is the sum of its rows and no two
-- devices write one. Vinterest's own ledger: the Worker stops serving these rows once AGENCY_COSTS is "0".
alter table public.agency_notes drop constraint agency_notes_kind_check;
alter table public.agency_notes add constraint agency_notes_kind_check check (kind in ('story', 'position', 'acclaim', 'priority', 'cost'));
