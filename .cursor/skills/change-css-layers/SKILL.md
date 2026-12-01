---
name: change-css-layers
description: Modifies Shutters accordion CSS — core mechanics or theme styling, grid animation, or CSS custom properties. Use when editing shutters-core.css, shutters-theme.css, or accordion visual/animation behavior.
---

# Change CSS Layers

## Decide layer first

| Change | File |
|---|---|
| Grid animation, chevron, header layout | `src/shutters-core.css` |
| Colors, borders, fills, content margins | `src/shutters-theme.css` (scoped to `.shutters-theme`) |
| Demo page layout | shutters-site `src/shutters-demo.css` (sibling repo) |

## Checklist

- [ ] Edit the correct layer — never put visuals in core CSS
- [ ] Preserve grid animation: `grid-template-rows: 0fr → 1fr` on `.shutters-content`
- [ ] Clip with overflow. Do not fade `.shutters-body` on close
- [ ] Keep theme spacing as child margin, not padding on the grid item, so a closed row can reach 0
- [ ] Keep `.shutters-body { min-height: 0; overflow: hidden; }`
- [ ] Theme rules stay under `.shutters-theme`, not `:root`
- [ ] Keep a visible `:focus-visible` ring (never bare `outline: none`)
- [ ] If library CSS changed: verify on https://shuttersjs.com/ after shutters-site deploy
- [ ] Run `npm run build` — check `dist/core.css` / `dist/theme.css` output
- [ ] Run `npm run agent:sync`

## Custom property reference

Theme, on `.shutters-theme`: `--shutters-bg-color`, `--shutters-border-color`, `--shutters-focus-color`, `--shutters-hover-bg`, `--shutters-open-bg`, `--shutters-text-color`

Timing stays in CSS unless the caller passed the option: `--shutters-animation-duration`, `--shutters-animation-easing`, `--shutters-animation-easing-close`

## Auto vs manual updates

| Auto | Manual |
|---|---|
| Inventory CSS file list | Visual review in browser |
