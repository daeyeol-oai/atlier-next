# Design QA

source visual truth path: `design/quiet-monograph-reference.png`
implementation screenshot path: `design/implementation-1487x1058.png`
viewport: `1487 x 1058` desktop; responsive evidence at `390 x 844`
state: English storefront home, default merchandising state, assistant collapsed
full-view comparison evidence: `design/design-comparison.png` combines the source and implementation at the matching desktop state and viewport.
focused region comparison evidence: `design/implementation-mobile-390x844.png` verifies the hero title, navigation, primary CTA, lead image, and collapsed assistant at the narrowest supported review viewport. Additional focused crops were unnecessary because the combined desktop evidence keeps all source regions legible at original resolution.
patches made since the previous QA pass: constrained the hero to a natural three-line measure; corrected mosaic column sizing and image minimum widths; reduced the story heading to a balanced two-line measure; fixed button color inheritance; localized page metadata; and verified EN/KO/ZH wrapping without horizontal overflow.

**Findings**
- [P3] Decorative editorial rail is intentionally simplified
  Location: desktop storefront, far-left edge of the source composition.
  Evidence: the source includes a vertical provenance rail and rotated captions; the implementation uses a clean outer margin so commerce navigation and content retain more horizontal room.
  Impact: minor visual-parity difference only; hierarchy, content, and interaction are unaffected.
  Fix: add the rail as a desktop-only decorative element if exact poster-level parity becomes a requirement.
- [P3] Trust messaging begins below the reviewed implementation fold
  Location: bottom edge of the desktop hero.
  Evidence: the source exposes three compact trust statements at the viewport edge, while the implementation prioritizes the mosaic and assistant launcher before the benefit strip.
  Impact: shipping, returns, and craft assurances require a short scroll; no functionality is missing.
  Fix: reduce the desktop mosaic height slightly or promote the benefit strip when optimizing specifically for above-the-fold trust conversion.

**Open Questions**
- None blocking. The two P3 differences preserve the selected Quiet Monograph direction and responsive commerce usability.

**Implementation Checklist**
- Typography: display serif scale, line height, and three-line hero wrapping match the selected direction; Korean and Chinese use locale-safe fallback stacks.
- Spacing and layout: desktop columns, mosaic rhythm, mobile stacking, safe areas, and assistant launcher placement were compared at matching states.
- Colors and tokens: warm paper, charcoal, muted olive, border, and overlay contrast are consistent with the source and remain readable.
- Image quality and assets: generated furniture photographs are high-resolution, consistently lit, correctly cropped, and free of placeholder imagery.
- App-specific copy: product names, prices, material captions, navigation, CTA language, and EN/KO/ZH translations were reviewed in-context.
- Responsive behavior: no horizontal overflow at 390 px; title wrapping remains natural in all three locales.
- Functional state: search, saved items, cart, assistant, authentication, checkout, and admin affordances remain visually distinct and accessible.

**Follow-up Polish**
- Optional P3 work is limited to the decorative desktop rail and earlier trust-strip exposure.

final result: passed
