
<!-- design-system skill -->
## Design system

Before any UI work, read `.claude/skills/design-system/SKILL.md` and follow it.

- Rules live in `markdown/STYLE.md`; props live in the package `index.d.ts`. Read them, never guess.
- Pick an existing part (STYLE 11.4) before writing any markup or CSS.
- Stacking, spacing and alignment follow STYLE 1, surfaces STYLE 2 (summary in the skill): edges sit on a row's four lines, and only the corrections listed in STYLE 1.3 move off them.
- Tokens only: no raw hex or px (1px lines and icon sizes excepted). Look via props; `className` and `style` for outer layout only.
- Never edit `node_modules`; change a folder copy of the design system only when a human asks. Never upload changed parts to the design-system repository. If no part fits, tell a human.
- Before you finish: build, grep for raw hex and px, and check light, dark and 360px width.
