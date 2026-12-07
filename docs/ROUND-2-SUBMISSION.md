# TrueBrief — Round 2 Submission Checklist

This document tracks the current submission evidence. Only verified, implemented functionality is described as complete. Items marked pending must be completed before final submission.

## Product links

- Live product: https://truebrief.netlify.app
- Public source repository: https://github.com/jayesh-lihekar/truebrief
- Phase 2 pull request: https://github.com/jayesh-lihekar/truebrief/pull/2
- Project PDF (Google Drive): **Pending — add the final anyone-with-the-link Viewer URL**

## Verified implementation

### User-facing functionality

- Analyze a client's request with a 3,000-character input limit.
- Extract details into predefined requirement fields.
- Classify requirements as confirmed, unclear, missing, or conflicting.
- Generate a structured project brief.
- Generate deliverables, clarification questions, priorities, and a resolve-before-start list.
- Highlight verified supporting evidence in the original client text and navigate to the evidence.
- Review requirement status summaries and navigate to filtered requirement lists.
- Switch between Light and Dark themes; retain the theme preference in browser storage.
- Save and retrieve briefs in the current browser.
- Submit client replies and optionally link them to clarification questions.
- Keep every submitted reply pending until an explicit accept/reject decision.
- On explicit acceptance, re-run analysis and record requirement change events.
- On rejection, preserve the accepted requirements.

### Technology and architecture

- Next.js 16 and React 19.
- JavaScript / JSX.
- Tailwind CSS 4.
- Zod for structured validation.
- Rules-based requirement detection and analysis engine.
- Next.js API routes for health, analysis, reply submission, and reply confirmation.
- Vitest for unit/API tests.
- Playwright with Chromium for browser E2E tests.
- GitHub Actions Quality Gate for lint, unit/API tests, production build, and browser E2E.
- Netlify production deployment.

## Verification evidence

- Phase 2 pull request #2 was merged into `main`.
- The GitHub Actions Quality Gate completed successfully for the Phase 2 code commit `5f8abca72ed83c512aad7385d0b9f2ba97ffe792`.
- The successful workflow included lint, unit/API tests, production build, Chromium installation, and browser E2E tests.
- Local Playwright verification on the deployed Phase 2 branch reported 5 passing browser E2E tests.
- Netlify showed the production deployment as Live for `phase2/reply-confirmation-browser-qa`.

## Known limitations — disclose honestly

- The active analysis engine is rules-based. No AI provider is currently connected to the live analysis pipeline.
- Saved briefs are stored in browser local storage, not in a shared server-side database.
- Reply state is currently held in the ReplyPanel component; persistent reply-history restoration after refresh is not complete.
- The project was observed with Netlify `Private` visibility; it must be changed to `Public` before anonymous/incognito verification.
- The final anonymous/incognito verification of the live URL has not yet been recorded in this checklist.
- The live deployment's configured production branch was `phase2/reply-confirmation-browser-qa` at the time of the Netlify setup. After PR #2 merged, switch Netlify's production branch to `main` before the next main-branch release, then verify the resulting deployment.
- A final updated project PDF and Google Drive sharing check are pending.

## Changes from the original proposal

**Pending source comparison.** Add the original Round 1 proposal before stating whether the scope changed. Do not claim "No changes" until the proposal has been compared with the delivered product.

## Three major improvements for Round 3

**Pending final selection by the project team.** Add exactly three substantial improvements only after the Round 3 scope is agreed. The team should commit to delivering the same three items it lists in the submission.

## Final submission checklist

- [ ] Open https://truebrief.netlify.app in a private/incognito browser without signing in.
- [ ] Test request analysis, result navigation, evidence, theme switching, and client reply accept/reject flows on the live URL.
- [ ] Switch Netlify's production branch to `main`, then verify the new production deploy.
- [ ] Add the final project PDF to Google Drive.
- [ ] Set Google Drive access to "Anyone with the link — Viewer".
- [ ] Test the PDF link in a private/incognito browser.
- [ ] Compare the delivered product against the original Round 1 proposal and document any changes.
- [ ] Finalize exactly three Round 3 improvements and ensure they are achievable.
- [ ] Re-check every submission link in private/incognito mode.
- [ ] Ensure only the team leader submits once for the team.
