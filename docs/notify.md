# Telling the team there's something to look at

`.github/workflows/notify.yml` emails the people in the `NOTIFY_TO` variable through Resend
(`scripts/notify.mjs`). The email is one or two sentences and a button to the link, by default the
internal page (https://internal.vinterest.team/).

## Sending one

- **By hand.** GitHub → Actions → Notify → Run workflow. Give a subject, what to look at, and the link.
  Claude can run it too when asked ("email Martin that Seller is on the internal page").
- **With a merge.** Put `[notify]` in a pull request's title or description. When it merges to `main` the
  email goes out, named by the pull request's title. Cloudflare takes about a minute to deploy, so the email
  can arrive a moment before the page changes.
- **On every push to main.** Set the `NOTIFY_ON_MAIN` variable to `1`. Off by default: `main` takes several
  merges a day.

## With every merge

A merge of the consumer app alone (the app or vinterest.app, with nothing of Agency's or Teams' in it and no
release notes) sends nothing: the notes and their reader are Agency's.

Every merge of a pull request to `main` also emails the people in the `RELEASE_TO` variable (Martin), as its
own job in the same workflow (`scripts/release-email.mjs`). It waits two minutes for Cloudflare to deploy, then
sends:

- what merged, by the pull request's title (an "Agency:" prefix becomes "Vinterest Agency: …" in the subject);
- a button to the main deploy of what changed, Agency first (https://vinterest.pages.dev/agency/), and a line
  for any other app the merge touched (Teams, the consumer app, the websites), worked out from the files;
- the release notes the merge added or changed in `site/teams/_internal-notes.html`, in full, each post with
  its link (`https://internal.vinterest.team/#rn-YYYY-MM-DD`) and "For Martin to review" numbered;
- a post counts as brought by the merge when it is new or gained or lost a group or a point; a post whose wording
  alone was touched isn't sent again. To send an earlier post with a merge (work that reached main before and
  wasn't emailed), put `[notes rn-YYYY-MM-DD]` in the merge's message;
- when the merge brought no new notes, a line saying so and a link to the latest post.

A push to main that isn't a merge sends nothing. Pictures in the notes stay on the internal page, behind its
sign-in. `node scripts/release-email.mjs --dry` with `RELEASE_COMMIT`, `RELEASE_FILES`, `RELEASE_BEFORE` and
`RELEASE_AFTER` prints the email instead of sending it.

## When someone leaves feedback

A note left in Agency's feedback (a right click, or a hold on a phone) or on the internal page's release notes is
emailed as it's saved: the note, who left it, where (the tab, prospect, agency and the words there, or the
section of the page) and a link. It goes to `FEEDBACK_TO`, by default carey@vinterest.app, and never to the
person who left it, so Martin's notes reach Carey and Carey's own send nothing. The Workers send it themselves
(`feedbackEmail` in `_worker.js` and `site/teams/_worker.js`), so it needs `RESEND_API_KEY` as a secret on the
**vinterest** and **vinterest-teams** Cloudflare Pages projects (Production and Preview). Without the key the
note is saved and no email goes.

## Set up once

Repository Settings → Secrets and variables → Actions:

| Kind | Name | Value |
|---|---|---|
| Secret | `RESEND_API_KEY` | The Resend key (the same account the sites' sign-up emails use) |
| Variable | `NOTIFY_TO` | Who gets it: one address, or several separated by commas |
| Variable | `NOTIFY_REPLY_TO` | Optional: where a reply goes |
| Variable | `RESEND_FROM` | Optional: the sender, default `Vinterest <hello@vinterest.app>` |
| Variable | `RELEASE_TO` | Optional: who gets the email with every merge, default martin@vinterest.app (several separated by commas) |
| Variable | `NOTIFY_ON_MAIN` | Optional: `1` to email on every push to main |

Until the key and `NOTIFY_TO` (or `RELEASE_TO`) are set the workflow runs, sends nothing and says which is missing.
Personal addresses stay in GitHub's settings, never in the repo; the two defaults above are Vinterest's own role addresses (Carey, 15 Dec 2026).
