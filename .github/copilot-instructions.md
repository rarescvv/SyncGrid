# UI & Design System Rules (Anti-Generic Aesthetic)

When creating or refactoring UI components (`*.tsx`, `*.css`), strictly follow these design standards:

1. **Banned "AI Slop" Patterns:**
   - NO purple, indigo, or violet gradients (`bg-gradient-to-r from-indigo-500...`).
   - NO glowing colored shadows (`shadow-indigo-500/20`) or heavy drop shadows.
   - NO emojis in headings, buttons, badges, or labels.
   - NO generic marketing hero banners above functional tools—open directly into the workspace.
   - NO excessive rounding (`rounded-2xl` / `rounded-3xl`); use crisp `rounded-md` (6px) or `rounded-lg` (8px) corners.

2. **Color & Surface Discipline (Swiss / Linear / Raycast Craft):**
   - Use an intentional, restrained neutral palette: deep charcoal/zinc surfaces (`#09090B`, `#111113`, `#18181B`) with hairline `1px` borders (`border-zinc-800`) instead of shadows for visual separation.
   - Use **one** single high-craft accent color (e.g., crisp emerald `#10B981` or warm amber `#F59E0B`) sparingly for active selections and primary actions only.

3. **Typography & Data Density:**
   - Load `Plus Jakarta Sans` (or `Geist`) for UI labels and `JetBrains Mono` for all timestamps, UTC offsets, clocks, and durations (`tabular-nums` enabled so numbers never jitter).
   - Prioritize tight, purposeful spacing, clear typographic hierarchy (size + weight + muted `text-zinc-400` secondary labels), and scannable data tables/grids over fluffy cards.

4. **Micro-Interactions:**
   - Add crisp `150ms` border/background transitions on hover, subtle active press states (`active:scale-[0.99]`), and clean keyboard focus rings (`focus-visible:ring-1 focus-visible:ring-zinc-500`).