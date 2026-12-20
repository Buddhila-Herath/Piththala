# 11 - UI, UX, responsive design and accessibility standards

Check each item after verification. Record evidence against its original ID. Mark an item N/A only with a reason.

## Interaction and visual design

Start from the tasks each role must complete. Use a shared design system and target WCAG 2.2 AA for web interfaces. This checklist covers selected criteria and cannot establish full conformance on its own.

### Navigation and visual hierarchy

- [ ] **UX01** Map the main tasks for each role. Give each screen a descriptive title, clear next action and a predictable path back. Enforce access on the server even when controls are hidden.
- [ ] **UX02** Use consistent labels for the same action. Preserve filters, scroll position and drafts when returning from detail pages. Make active navigation and selected states distinguishable.
- [ ] **UX03** Define semantic tokens for text, surfaces, borders, focus, success, warnings and errors. Document typography, spacing, radii and elevation. Use a small spacing scale such as 4, 8, 12, 16, 24 and 32 px as a starting point.
- [ ] **UX04** Check contrast against the actual background, including translucent panels. Provide a solid fallback for blur effects. Avoid motion that obscures content and respect reduced-motion preferences.

### Components and accessibility

- [ ] **UX05** Use native links, buttons, fields and headings where possible. Provide accessible names for icon buttons. Ensure logical focus order, visible focus and keyboard operation.
- [ ] **UX06** For WCAG AA, check normal text at 4.5:1 and large text at 3:1. Check essential control boundaries and state indicators at 3:1 against adjacent colors where applicable. Pair color with text or symbols.
- [ ] **UX07** Check the WCAG 2.2 minimum target size criterion of 24 by 24 CSS pixels or an applicable exception. Prefer larger targets for frequent touch actions.
- [ ] **UX08** For modal dialogs, label the dialog, move focus inside, contain it while open and restore focus on close. Offer an obvious way to cancel. Use explicit action labels for destructive choices.
- [ ] **UX09** Support translated content and local formatting for dates, units and currencies. Check real language samples and font coverage. Avoid constructing translated sentences from unrelated fragments.

### State matrix

| State | Required experience |
| --- | --- |
| Loading | Communicate progress, retain context and prevent duplicate actions |
| First use | Explain what belongs here and offer a useful first action |
| No matches | Show applied filters and a way to clear them |
| Partial failure | Keep usable content and retry the failed section |
| Offline | Explain what is saved locally and what still needs synchronization |
| Access denied | Give a safe next action without exposing restricted information |
| Success | Confirm the result and indicate where it can be found |

### Usability review

- [ ] **UX10** Test common and destructive tasks with representative users. Observe completion, time, errors, abandonment and recovery. Record confusion in the user's own words.
- [ ] **UX11** Verify screen reader announcements, keyboard-only use, zoom, touch and supported languages. Compare empty, loading, error and populated states across roles.
- [ ] **UX12** Prioritize fixes by task impact and frequency. Retest changed flows and document remaining barriers, owner and review date.

### Worked example

For a seller removing a listing, identify the exact listing, explain whether removal is reversible and label the action Remove listing. On failure keep the listing visible and offer recovery. After success announce the change and move focus to the next meaningful control.

### Reference

[W3C Web Content Accessibility Guidelines 2.2](https://www.w3.org/TR/WCAG22/)

## Responsive layouts and device testing

Design for the available content width, text size and input method. Use the widths below as test examples. Choose breakpoints where the actual layout begins to fail.

### Layout and content

- [ ] **RESP01** Set a device-width viewport and preserve zoom. Start from a readable narrow layout. Constrain line length and maximum content width on wide screens.
- [ ] **RESP02** Use flexible grids, wrapping and relative units. Apply container queries for reusable components when supported. Keep visual and keyboard order aligned.
- [ ] **RESP03** Allow long URLs, product names, translated labels and currency values to wrap. Let cards grow vertically. Avoid hiding essential actions at smaller sizes.
- [ ] **RESP04** Provide responsive image sources, intrinsic dimensions and sensible crops. Check that a subject, label or price is still visible after cropping.
- [ ] **RESP05** Treat wide data tables as a special case. Keep headers associated with cells and contain scrolling in a labeled region when two-dimensional viewing is necessary.

### Interaction

- [ ] **RESP06** Support touch, mouse and keyboard. Make hover actions available by focus and activation. Aim for generous touch targets and test adjacent controls for accidental activation.
- [ ] **RESP07** Check sticky headers, safe areas, virtual keyboards and bottom navigation. Ensure focused fields and submit controls remain reachable in both orientations.
- [ ] **RESP08** Adapt navigation and dialogs without resetting selections or losing focus on resize. Restore focus when a temporary menu closes.

### Reusable card grid

```css
.cards {
  display: grid;
  gap: 1rem;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 16rem), 1fr));
}
.cards > * {
  min-inline-size: 0;
  overflow-wrap: anywhere;
}
.cards img {
  max-inline-size: 100%;
  block-size: auto;
}
```
Use a semantic list for related results. Test one card, several cards, empty results and a long unbroken label inside a narrow sidebar.

### Verification matrix

| Condition | Inspect |
| --- | --- |
| 320 and 375 CSS px | Reflow, menus, no page-wide horizontal scroll for ordinary text |
| 768 and 1024 CSS px | Split views, orientation changes and tablet touch |
| 1440 CSS px and wider | Line length, image clarity and excessive whitespace |
| 200% text and 400% page zoom | Clipping, hidden actions and focus visibility |
| Long translations and slow images | Wrapping, stable layout and fallback content |

### Sign-off

- [ ] **RESP09** Test around each breakpoint, including one pixel either side. Run keyboard checks and use at least one real target device where possible. Record browser, viewport, zoom, content state and screenshot.

### Reference

[W3C guidance on reflow](https://www.w3.org/WAI/WCAG22/Understanding/reflow.html)

## WCAG 2.2 AA verification

Review complete journeys, including authentication, forms, dialogs and error recovery. Include every applicable Level A and AA criterion in a formal assessment. Use these checks alongside the design and layout sections.

- [ ] **A11Y01** Provide meaningful text alternatives for informative images and empty alt text for decorative images. Include captions for prerecorded synchronized audio and describe essential visual information as required (1.1.1, 1.2.2, 1.2.5).
- [ ] **A11Y02** Check meaningful reading order, headings, table associations and page language. Set language changes on translated passages. Inspect the accessibility tree (1.3.1, 1.3.2, 3.1.1, 3.1.2).
- [ ] **A11Y03** Complete each task with only a keyboard. Verify skip navigation, logical focus order, no traps and visible focus that sticky elements never fully obscure (2.1.1, 2.1.2, 2.4.1, 2.4.3, 2.4.7, 2.4.11).
- [ ] **A11Y04** Provide a single-pointer alternative to dragging unless an exception applies. For example, offer Move up and Move down controls for sortable lists. Check visible labels match accessible names (2.5.3, 2.5.7).
- [ ] **A11Y05** Identify errors in text, offer corrections when known and safe, and allow review or correction of consequential submissions. Avoid asking for information already entered in the same process unless an exception applies (3.3.1–3.3.4, 3.3.7).
- [ ] **A11Y06** Allow password managers and paste. Check authentication and recovery for cognitive tests without an accessible alternative or permitted exception (3.3.8).
- [ ] **A11Y07** Verify custom controls expose names, roles, values and state changes. Confirm a screen reader announces meaningful results and errors without unnecessary focus shifts (4.1.2, 4.1.3).

Record the route, affected step, browser, assistive technology, criterion, expected behavior, observed result and retest evidence. Combine automated scans with manual testing. [WCAG 2.2 criteria](https://www.w3.org/TR/WCAG22/)

## Component acceptance examples

- [ ] **UX13** Define tokens for tap area, focus outline, typography and spacing. Consider 44 by 44 CSS pixels as a comfortable target for primary touch controls. Check WCAG 2.2 AA minimum sizing and exceptions separately.
- [ ] **UX14** For reversible changes, provide a reliable undo action where practical. For irreversible actions, identify the affected item and consequence before confirmation. Test cancellation, failure and focus restoration.
- [ ] **UX15** If using fluid type with CSS clamp(), include relative units and verify text enlargement at 200%. Test a long localized button label and a narrow dialog with the virtual keyboard visible.

## Review record

| ID | Status | Evidence or exception | Owner | Review date |
| --- | --- | --- | --- | --- |
| UX01 | Pending | | | |
| RESP01 | Pending | | | |
| A11Y01 | Pending | | | |

