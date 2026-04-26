# Process Native Starter — Ideas

Backlog of potential features and enhancements for `pns`.

---

## 1. `pns design-system` — Brand-Driven Design System Generator

**Status:** Idea
**Inspiration:** Phase-1.4 `.ai/reference/design/` artifacts (BRAND-GUIDELINES.md, COLOR-SYSTEM.md, DESIGN-SYSTEM.md)

### Problem

Every new Process Native project needs a design system, but building one from scratch is expensive and slow. The phase-1.4 clinic-native project proved that a well-researched design system (brand guidelines, color science for 8-hour use, ShadCN theme variables, component patterns) dramatically accelerates frontend development. That work took significant effort — it shouldn't be one-off.

### Vision

`pns design-system` works like a top-tier design agency compressed into a CLI workflow. Given a client's brand colors, industry, and usage context, it produces production-ready design artifacts:

```bash
pns design-system \
  --primary-color "#2B9E7C" \
  --industry medical-wellness \
  --usage-hours 8 \
  --locale pl \
  --output .ai/reference/design/
```

### Output Artifacts

| File | Content |
|------|---------|
| `BRAND-GUIDELINES.md` | Brand archetype, positioning statement, voice & tone, audience analysis, content principles — structured from client discovery inputs |
| `COLOR-SYSTEM.md` | oklch-native color research: domain-specific status colors (visit states, payment methods), 8-hour comfort science, contrast compliance, dark mode derivation |
| `DESIGN-SYSTEM.md` | Implementation-ready ShadCN theme (`globals.css`), typography scale, spacing system, component patterns, motion guidelines, accessibility rules |

### How It Would Work

1. **Input collection** — Client brand colors (1-3), industry vertical, daily usage hours, target audience description, existing Figma link (optional)
2. **Color science pass** — Derive full oklch palette from brand colors: semantic scales, status conventions for the industry, comfort-optimized backgrounds for the usage duration, WCAG AAA contrast verification
3. **Brand voice pass** — Generate brand archetype, positioning, tone guidelines based on industry + audience + client values (interactive Q&A or from discovery docs)
4. **Design system pass** — Produce ShadCN-compatible `globals.css`, typography tokens, spacing scale, component pattern library, icon recommendations
5. **Validation** — Check contrast ratios, color blindness simulation, 8-hour fatigue scoring, ShadCN variable completeness

### Key Design Principles (from phase-1.4 learnings)

- **oklch-native** — All colors defined in oklch for perceptual uniformity. No hex-first workflows.
- **8-hour comfort** — Background luminance 0.97-0.98 with low chroma tint. Pure white (#FFF) causes measurable eye fatigue over extended use.
- **Industry-aware status colors** — Medical uses traffic-light-extended semantics (blue=scheduled, teal=confirmed, amber=checked-in, purple=in-progress, green=completed, red=cancelled, gray=no-show). Other industries get their own researched conventions.
- **Desaturation by default** — High chroma reserved for destructive actions and primary accent. Tool aesthetic, not marketing aesthetic.
- **Anti-archetype: The Hero** — Brand guidelines should position the software as a better tool, not a rescuer. Users are competent professionals who deserve tools matching their expertise.

### Dependencies

- ShadCN/ui + Tailwind CSS v4 (oklch support)
- Could leverage AI for brand voice generation from structured prompts
- Figma MCP integration for importing existing brand assets

### Open Questions

- Interactive Q&A mode vs. batch input from discovery docs?
- Should this be a `pns` subcommand or a standalone tool?
- How much should be generated vs. templated with curated defaults per industry?
