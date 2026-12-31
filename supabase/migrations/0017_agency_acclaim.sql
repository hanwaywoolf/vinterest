-- Critics' scores and awards found for an agency's wine (seller-acclaim.js; the Worker's /agency-api op
-- acclaim_find): a third kind of agency_notes row, key the wine's id and year, written only by the Worker after its
-- own web search, found or not, so no wine is searched twice. `value` is {items, at, usage}; usage (tokens and
-- searches, for Vinterest's own costing) never leaves the Worker.
alter table public.agency_notes drop constraint agency_notes_kind_check;
alter table public.agency_notes add constraint agency_notes_kind_check check (kind in ('story', 'position', 'acclaim'));
