# PM-02 global design system

PropManager uses DM Sans with a system sans-serif fallback. The shared styles in `src/index.css` define a slate text scale, light surfaces, blue actions, and green, amber and red status colors. Use the existing semantic variables for surfaces, text, borders and statuses. The control border and focus ring have separate tokens from decorative borders. The stylesheet also honors the user's reduced-motion preference.

| Element | Shared implementation |
| --- | --- |
| Buttons | Use `btn` with `btn-primary`, `btn-secondary` or `btn-danger`. Use `btn-sm` and `btn-full` where the layout requires them. |
| Forms | Use `form-group`, `form-label`, `form-input` and `form-select`. Associate labels with controls and set `aria-invalid` after validation when appropriate. |
| Tables | Use semantic table markup in `table-wrap`. Existing pages retain their mobile summary cards. |
| Icons | Use `icon` with `icon-add` or `icon-close` for the shared action glyphs. Hide decorative icons from assistive technology and label icon-only buttons. |
| Dialogs | Use `Modal` with a title and close callback. It uses a native dialog for focus containment and supports Escape, the close button and backdrop dismissal. |
| Feedback | Use `Alert` with `error`, `info` or `success`, and `LoadingIndicator` for page loads. |

The PM-03 through PM-05 workspace preview adds a role-based desktop sidebar, mobile tabs and account dialog, shared page headers, landlord dashboard shortcuts and property cards, and a responsive tenant sign-in and bill layout. The payment history data source and password recovery flow remain tracked in the PM-01 notes.
