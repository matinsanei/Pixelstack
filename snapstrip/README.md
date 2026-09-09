# snapstrip

A Swiper-class carousel engine powered by **native scroll** — the compositor thread does the
panning, a ~100-line helper layer adds the manners. Zero transform hacks, zero rAF physics
loops running your scroll, zero megabytes of icon/carousel runtime.

Born from a production incident: replacing Embla with this architecture on a real storefront
cut total client JS from **8328 KB → 3184 KB raw (−62%)** and deleted a **987 KB (gzipped)
monster chunk** entirely — while scrolling got *smoother*, not worse.

## Why this exists

| | Swiper / Embla | snapstrip |
|---|---|---|
| Scroll runs on | Main thread (pointer events → physics → `transform` writes) | **Compositor thread** (`overflow-x-auto` + `scroll-snap`) |
| JS cost per scroll frame | rAF loop + observers + React renders | **Zero** |
| Runtime weight | ~30–140 KB engine | ~3 KB helpers |
| Low-end phone feel | Jank under CPU contention | Native momentum, always smooth |
| Loop / coverflow / 3D effects | Yes | Deliberately no (see scope) |

Libraries are general-purpose: one architecture must serve loop mode, autoplay, thumbs
galleries, parallax and IE11-era browsers — so they *must* own the scroll path in JS.
If your requirement is "the user can scroll this strip, with arrows and momentum",
you are paying for an airplane to go around the block.

## Architecture

```
┌─────────────────────────────────────────────────────────┐
│  ScrollStrip (overflow-x-auto, snap, overscroll-contain) │
│  ┌─────┐ ┌─────┐ ┌─────┐                                 │
│  │slide│ │slide│ │slide│  …  plain flex children         │
│  └─────┘ └─────┘ └─────┘                                 │
└─────────────────────────────────────────────────────────┘
        ▲ native pan (touch / wheel / scrollbar / keyboard)
        │ + 4 tiny controllers, each idle unless used:
        │
        ├─ useDragToScroll   mouse drag → scrollLeft (threshold-gated)
        ├─ useMomentumGlide  flick velocity → rAF exponential decay
        ├─ useStripArrows    scrollBy with RTL-aware sign
        └─ useActiveIndex    scroll listener → index for dots/pagination
```

Five rules that keep it fast (each learned the hard way):

1. **Never `translateZ(0)` the whole strip.** Promoting N slides into one composited
   texture costs megabytes of low-end GPU memory. Let the browser tile layers itself.
2. **Snap is for idle only.** `snap-x` + programmatic `scrollLeft` writes fight:
   the browser yanks to the snap point mid-gesture (visible jump). Apply `snap-none`
   while dragging/gliding, restore on settle.
3. **Drag engages after a threshold (5px).** Plain clicks must never touch the scroll
   path — otherwise the browser suppresses the click (capture + sub-pixel scroll
   between down and up kills it). Post-drag taps die in a click-capture suppressor.
4. **Touch is the browser's business.** Only emulate drag for `pointerType === "mouse"`.
   Native touch momentum is unbeatable; don't intercept it.
5. **No `scroll-smooth` class with drag.** It animates every `scrollLeft` write into
   rubber-banding. Arrows pass `behavior: "smooth"` explicitly instead.

## API (planned, Swiper-familiar)

```tsx
import { ScrollStrip, useStripArrows } from "snapstrip";

<ScrollStrip
  snap="proximity"          // 'none' | 'proximity' | 'mandatory'
  momentum={{ friction: 0.975, minVelocity: 0.12 }}  // desktop mouse glide
  drag="mouse"              // 'mouse' | 'all' | false (touch always native)
  rtl={locale === "fa"}     // sign-aware arrows + velocity math
  onActiveChange={setIndex} // for dots / pagination / thumbs sync
  renderPrev={...} renderNext={...}
>
  {products.map(p => <ProductCard key={p.id} product={p} />)}
</ScrollStrip>
```

## Swiper feature map — what ports, what doesn't

| Swiper feature | snapstrip approach | Status |
|---|---|---|
| Free-mode pan + momentum | Native (touch) + rAF glide (mouse) | Done |
| Arrows / scrollBy | `scrollBy` + RTL sign | Done |
| Dots / pagination sync | `scroll` listener → `activeIndex` (rAF-throttled) | Next |
| Autoplay | `setInterval` + `scrollBy`, pause on interaction | Next |
| Breakpoints (per-view) | Pure CSS (`flex-basis` per breakpoint) — zero JS | Done |
| Thumbs gallery | Two strips sharing `activeIndex` | Next |
| Loop mode | Cloned head/tail slides + silent re-offset on idle | Research |
| Virtual slides | `content-visibility: auto` + render window | Research |
| Coverflow / cube / 3D | Requires transform ownership — out of scope by design | Won't do |
| Nested sliders | Native nested overflow "just works" (needs touch-action care) | Research |

Honest boundary: anything requiring *owning* the frame (3D effects, seamless loop
without clones) contradicts the architecture. snapstrip covers ~90% of real storefront
carousels — product strips, brand sliders, category rails — at a fraction of the cost.

## Momentum tuning (the Swiper-calm feel)

Glide distance ≈ `v₀ × 16.7ms / (1 − friction)`:

| friction | time constant | 2 px/ms flick travels |
|---|---|---|
| 0.95 | ~330 ms | ~660 px (1–2 cards) |
| **0.975** | **~660 ms** | **~1300 px (3–5 cards, calm ease-out)** |
| 0.985 | ~1100 ms | ~2200 px (floaty) |

- Release velocity comes from a **trailing 120 ms window**, not a whole-gesture average —
  sharp flicks keep their peak, slow drags settle via snap instead.
- Engage threshold **0.12 px/ms**; stop epsilon **0.02**; hard stop at scroll boundaries.

## Prior art (researched Sep 2026 — the idea is validated, the gap is real)

| Package | Native scroll? | Mouse momentum glide? | Notes |
|---|---|---|---|
| [Blossom Carousel](https://github.com/jespervos/blossom-carousel) | Yes + custom drag physics | Yes (all pointer types) | Closest vision match; Embla/Swiper migration guides; experimental loop |
| [react-snap-carousel](https://www.npmjs.com/package/react-snap-carousel) | Yes, headless hook (~1 kB, 22K dl/wk) | No | State only (`useSnapCarousel`), no drag/momentum layer |
| [@forgedevstack/rail](https://registry.npmjs.org/@forgedevstack/rail) | CSS-mode option | Yes (FreeMode) | Full Swiper-like modules, but a bigger abstraction again |
| [n-carousel](https://github.com/radogado/n-carousel) | Yes (~12 KB, RTL, endless) | Basic | Vanilla, 2020-era, no framework API |
| [swiffy-slider](https://www.swiffyslider.com/) | Yes (~3.5 KB, CSS-only mode) | No | Markup-driven, no momentum glide |
| [snap-carousel.js](https://github.com/corentin-gautier/snap-carousel) | Yes (web component, loop, autoplay) | No | No mouse glide physics |
| [@minusplusmultiply/axis](https://registry.npmjs.org/@minusplusmultiply/axis) | Yes, React-first | No | Layout-focused (edge-to-edge), no drag physics |

**The gap snapstrip fills:** nobody combines *Swiper-calm mouse momentum glide* +
*snap-fight/click arbitration rules* + *RTL-first* + *measured low-end proof* in one
React-first package. That combination is the differentiator — not native scroll alone.

## Roadmap

- [x] Core strip + mouse drag + momentum glide + RTL (proven in production)
- [ ] `useActiveIndex` + `<Dots>` (scroll listener, rAF-throttled)
- [ ] Autoplay controller (pauses on pointerdown/wheel/hidden tab)
- [ ] Loop via edge clones + idle re-offset
- [ ] Package scaffold (`tsup`, tree-shakable ESM/CJS, React 18/19 peer)
- [ ] Benchmarks page: snapstrip vs Swiper vs Embla on Moto G-class hardware
- [ ] npm publish as `snapstrip`

## License

MIT — planned.
