-- Agency Priority (seller-priority.js): what an agency wants sold, a fourth kind of agency_notes row. A brand priority
-- is key `b:<producer>` with value true; a wine's flags are key `w:<wine id>` with value {incentive, margin}. Shared
-- with the agency's colleagues through the Worker's /agency-api (notes_save, notes_list), as stories and positioning are.
alter table public.agency_notes drop constraint agency_notes_kind_check;
alter table public.agency_notes add constraint agency_notes_kind_check check (kind in ('story', 'position', 'acclaim', 'priority'));
