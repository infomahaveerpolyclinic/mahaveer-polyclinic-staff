# Staff refreshment POS product-grid update

- Desktop product grid has **five cards per row**, with **six** at >=1650 px browser width.
- At narrower browser widths it responsively becomes four or two columns, preserving legibility.
- Product photos now use `object-fit: contain` with inset padding rather than `cover`, keeping the full photo visible inside each card (including bottle tops and cup handles).
- Cards are compact; search, stock indicators, drag-and-drop, Add to bill, payment and checkout logic remain unchanged.
- Existing frontend package and API contract remain unchanged; no backend or database migration needed.

Deployment: `npm ci && npm run build`, redeploy the resulting `dist` directory.
