# Buzz integration

The navigation/message/composer/control, presence, activity-status, polarity-scope
and terminal connections were rechecked against Buzz desktop **0.7.16**, source
commit [`b1e1cd82`](https://github.com/block/buzz-app/tree/b1e1cd82dd32e909aeb366fc587f0a50be1c2161).
Earlier coverage of other consumers used 0.7.9; the recheck does not establish
coverage of every role added since that version.
The audit follows actual CSS/JavaScript consumers, not just the names of generated
swatches. Static source coverage is not proof that every optional screen was
opened in the installed application.

| Surface | Connection |
| --- | --- |
| Navigation, messages, composer, menus and controls | Buzz semantic surface, text, state, focus and border roles |
| Diff additions/removals | Shared success/danger ink and fill roles, with the host’s `+`/`−` cues |
| Plain code blocks | Host panel and standard-text roles |
| Mermaid diagrams | Host’s CSS-variable bridge; independent of ANSI exports |
| Built-in terminal | Panel, standard text and accent selection, refreshed through root style changes |
| Huddles, presence and Todos | Contrast-solved call decisions, inverse labels and semantic status icons |
| Completed/failed activity headers | Existing success/danger fills and their paired signal inks |
| Source ramps on Colors | Twelve source shades per family; UI inks and fills are separately solved |
| ANSI exports on Colors | Sixteen exported console colors; not the terminal’s ANSI configuration |

Colors supplies the surface roles Buzz desktop 1.0.17 uses for sidebar cards,
received bubbles and their hover state in thread sheets, toast actions, and
inset areas in search and working docs. Selected reaction counts also use
inks paired with their fills. These colors follow the generated appearance
when Colors and Buzz use different light/dark modes.

The pinned terminal
[`appearance.ts`](https://github.com/block/buzz-app/blob/b1e1cd82dd32e909aeb366fc587f0a50be1c2161/src/bundled/terminal/appearance.ts)
supplies background, foreground, cursor and selection but deliberately leaves
ANSI colors to xterm. Its
[`renderer.ts`](https://github.com/block/buzz-app/blob/b1e1cd82dd32e909aeb366fc587f0a50be1c2161/src/bundled/terminal/renderer.ts)
watches root `style` changes. Chroma owns only the three consumed properties,
avoids identical writes and restores their prior values on disable/default.
No terminal private object, synthetic resize or Buzz source change is used.

The original source palette contains `--primary`, `--border` and `--danger`.
Buzz uses those names as legacy aliases. Chroma reconnects them to its generated
semantic roles so legacy inputs, upload progress and borders do not bypass the
contrast-solved UI palette. The original source ramps remain available for
previews and export.
Legacy removal exports `--token-rem-bg/txt` explicitly reference the protected
Red source family, rather than decorative Secondary. Native Buzz diffs use the
separately solved success/danger roles, not those raw export shades.

Online avatar dots retain the existing success icon and outline. Away dots use
the warning icon shade, while availability labels keep warning text ink over
their status tint. Offline uses the same icon contrast solve at zero chroma.
Completed and failed activity headers use generated success/danger fills with
their paired inks; working/unknown rows retain the host's existing role recipes.

Explicit local light/dark owners receive the corresponding generated polarity,
even when it differs from the main page. This preserves readable media controls
over a fixed black canvas. Buzz’s accent-preview subtrees keep their native
preview colors. Ordinary component-local role aliases are not flattened.
Raised composer controls retain their local context and take their three
interaction tones from the nearest generated light/dark palette.
Legacy control fills, text, and keyboard focus also resolve in the nearest
explicit appearance scope. Otherwise CSS inherits those aliases after they
have already taken a value from the root palette.

Run `npm run test:host -- /path/to/buzz-app` after building Colors, using a
Buzz 1.0.17 checkout with its Playwright browsers installed. The WebKit and
Chromium fixture uses Buzz's own styles for sidebar cards, thread sheets,
Search insets and toast actions. It also checks categorical Search icons,
selected reactions, scoped keyboard focus, accent previews, and the return
to Buzz Default.

Dark prominent fills are bright with dark ink; light prominent fills are dark
with light ink. The same inverse ink serves badges and incoming-call labels.
The public `.buzz-switch-control` uses a local semantic binding for its unchecked
thumb, because Buzz otherwise reuses the prominent ink over a subtle track.
Tests include both switch states, call fills as both buttons and phone icons,
Todo status icons, and tinted availability labels.
During a palette commit, an owned flag briefly suppresses CSS transitions until
the new fills and inks are painted together. For a finite fade the guard stays held across its samples, then clears after two animation
frames; ordinary hover/motion transitions return afterward. A hidden window or
reduced-motion preference commits the target without a running animation. The
terminal receives at most twelve changed palette samples per second.
Merged-PR icons retain a fixed categorical purple, with separate contrast solves
for ordinary and own-message backgrounds; decorative hue rotation does not
turn them into a different GitHub state.
The purple Search chat icon and merged pull request badge use a matched fill and
ink in the active appearance.

## Limits

- ANSI sixteen-color, indexed-color and explicit RGB terminal output keep the
  host/application colors; changing these needs a Buzz terminal theme interface.
- Native huddle windows receive Buzz’s mode, not the plugin’s CSS palette.
- Media editing colors, categorical charts, avatars, illustrations, OS chrome
  and embedded remote sites are not promised to follow the three color inputs.
- Plugins with their own fixed colors can bypass Buzz’s semantic roles.
- Numeric tests cover the declared role/context graph and sampled overlays.
  They do not establish comfort for every person or every possible host/plugin
  combination. APCA targets supplement the stated WCAG checks.

All plugin overrides are lifecycle-owned. Disabling restores Buzz’s own theme;
the plugin does not change Buzz source code or its saved appearance preference.

## Workspace scrolling

Buzz 0.7.9 workspace pages fill a fixed-height panel/frame whose overflow is
clipped. Unlike document pages, their host wrapper supplies no scroll area.
Colors therefore owns `.chroma-colors-scroll` at 100% height, with the centered,
responsive `.chroma-colors-page` inside it. No viewport-height guess or global
body overflow override is needed. `tools/check-workspace-scroll.py` reproduces
the host wrapper in native WebKit and verifies that expanded agent controls can
be reached while the document itself remains stationary.
