# TrueBrief — Reply Confirmation Manual Browser QA

## What manual browser QA means

Manual browser QA is a human tester opening the running app in a real browser and exercising the visible workflow, rather than checking only source code or unit tests. The tester verifies the displayed state, browser interactions, loading and error messages, responsive layout, and whether the UI agrees with the API result.

## Preconditions

1. Start the app with `npm run dev` or build and start it with `npm run build && npm run start`.
2. Open the app in Chromium or Chrome.
3. Enter a request that creates unresolved questions, for example:
   - We need a website for Green Plate Restaurant.
   - Required pages are Home, Menu, About Us, and Contact.
   - Use a green and cream design.
   - The target launch date is 30 June 2027.
   - The restaurant owner will provide the logo and food photographs.
   - Customers should be able to contact the restaurant by phone and WhatsApp.
4. Run analysis and open Client Reply Tracking.

## Manual test cases

### A. Linked reply — acceptance required

1. Select the Budget clarification question in the link dropdown.
2. Enter: `The project budget is INR 65000.`
3. Process the reply.
4. Confirm it appears as `pending confirmation`, not accepted.
5. Confirm the requirement field is preselected as Budget and disabled while linked.
6. Before accepting, confirm the accepted requirement values and requirement change history have not changed.
7. Select Accept reply.
8. Confirm the reply becomes accepted, the analysis updates, and the budget change appears in Requirement Change History.

**Pass condition:** Linking a question identifies the field but never counts as approval.

### B. Unlinked reply — acceptance required

1. Leave the clarification link set to `No linked question`.
2. Enter: `The project budget is INR 65000.`
3. Process the reply.
4. Confirm it stays pending and Budget is suggested as the field when inference is unambiguous.
5. Confirm the field can be changed only when the reply is unlinked.
6. Explicitly accept it.
7. Confirm the analysis changes only after acceptance.

### C. Rejection

1. Submit another unlinked reply with a concrete value.
2. Select Reject reply.
3. Confirm the status becomes rejected.
4. Confirm requirement items and requirement change history remain unchanged.
5. Confirm the decision controls disappear for the decided reply.

### D. Validation and failure states

1. Submit an empty reply; submission must be blocked.
2. Paste more than 3,000 characters; the input must enforce the 3,000-character limit.
3. Disconnect the network before processing; an actionable API error must appear and the reply must not appear as saved.
4. Try a malformed or unknown question ID through the API; the API must return a 400 response.
5. Try to accept with a field that conflicts with the detected field or linked question; the API must reject it with 400.
6. Retry a reply after it has already been accepted or rejected; the API must reject the second decision with 409.

### E. Responsive and accessibility checks

1. Repeat the linked and unlinked flows at desktop and narrow mobile widths.
2. Verify form labels, status messages, disabled field state, and buttons remain visible and usable.
3. Verify validation feedback is announced and visible without relying on colour alone.
4. Verify keyboard navigation can reach the link selector, reply input, field selector, and decision buttons.

## Automated browser coverage

Run the Playwright suite with:

```bash
npm run build
npx playwright install chromium
npm run test:e2e
```

The linked-question regression is covered by the Playwright test named `keeps linked clarification replies pending until explicitly accepted`.

**Execution note:** This document is the manual test checklist. A checklist is not evidence that a human browser session has already been run; record the browser, build, date, and outcome after executing it.
