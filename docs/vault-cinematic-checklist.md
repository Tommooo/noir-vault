# Noir Vault: Vault Opening Cinematic Checklist

Restraint pass, Thomas, 29 Dec 2026. Quiet luxury. Visual busyness is marked `[-] skipped: restraint (Thomas, 29 Dec)`. Remaining unfinished items are `[-] deferred` after the 29 Dec scope cap. Realism and smoothness stay.

## Scope cap
Thomas, 29 Dec 2026: finish the stripped-back vault, the two phone-width bug fixes, their regression tests, and the short deployed-preview recording. No further checklist batches.

## Restraint skips
Cinematic items skipped for restraint: 3, 4, 5, 6, 9, 14, 27, 36, 37, 38, 39, 40, 41, 42, 44, 46, 49, 50, 52, 54, 55, 56, 58, 60, 71, 88, 89.
Research items skipped for restraint: 2, 3, 5, 6, 7, 8, 9, 14, 40, 41, 42, 43, 45, 49, 51, 52, 53, 54, 55, 56, 57, 64, 83.
Each of those is `[-] skipped: restraint (Thomas, 29 Dec)`.

Hard rules kept: native passive scroll, one rAF loop, transform/opacity DOM motion, no EffectComposer, no mid-scroll loading, wheel-only door, one poster, two sizes, no sprite sheets, no AI video, `#0B0B0C` ground.

## A. Wheel and bolt mechanics, timing curves (1–14)
1. [x] Wheel breakaway holds for the first 3% of the wheel beat before the spokes turn.
2. [x] Wheel travel uses ease-in acceleration, a linear cruise, then an ease-out settle.
3. [-] skipped: restraint (Thomas, 29 Dec). 60° detents overshoot by 1.2° and settle on a damped sine.
4. [-] skipped: restraint (Thomas, 29 Dec). Unlock recoil is 2.5° at the end of the wheel turn.
5. [-] skipped: restraint (Thomas, 29 Dec). Hub medallion counter-rotates 3.5% of the wheel angle as a separate group, with no extra material pass beyond the existing hub meshes.
6. [-] skipped: restraint (Thomas, 29 Dec). Door face gives 3 mm inward at unlock, then returns as the swing starts.
7. [x] Door swing starts at progress 0.34, a 0.04 beat after wheel end 0.30, as a pure function of progress.
8. [x] Door swing uses a heavy ease-out mixed with a critically damped settle.
9. [-] skipped: restraint (Thomas, 29 Dec). Desktop swing ends at 102° with no bounce; mobile swing is capped at 80°.
10. [x] Door-side hinge barrels are parented to the door pivot and rotate with the slab.
11. [x] Open-door bolt bars retract in a stagger on the mechanism plate and stay hidden until the slab has swung.
12. [x] Timing constants and curves live in `src/lib/choreography.ts` and `src/lib/vault.ts`.
13. [x] Beats are a pure function of damped progress.
14. [-] skipped: restraint (Thomas, 29 Dec). Damping stays delta-time based. A faster lambda engages only when the scrub error exceeds 0.14, so flicks stay coherent without time-based tweens.

## B. Metal PBR detail (15–32)
15. [x] Front face is `#1F2126`, metalness 1, roughness 0.37.
16. [x] Radial lathe anisotropy on the face and rings, with circular brushed anisotropy on the wheel.
17. [x] Slab edge and back use the same titanium material.
18. [-] deferred. Micro-bevels are in the rim, chamfer, and hinge geometry, not a separate 1 mm pass on every edge.
19. [x] Chamfered bezel rings catch the key light.
20. [x] Bezel bolts use a hex-recess normal and chamfer catch-light.
21. [x] Faint roughness variation on the steel maps.
22. [x] Edge-wear polish on high-contact rims and gold edges.
23. [x] Gold is `#D2B475`, metalness 0.95, roughness 0.26–0.28, with brushed grain.
24. [x] Gold has an emissive and outgoing-light floor so it does not fall to brown.
25. [x] Knurled grip ends with normal detail.
26. [x] NV medallion uses a recessed bump and bevel rings.
27. [-] Serial ring skipped: small engraved type shimmers on iPhone and is not needed for the open beat.
28. [x] Dark satin gasket on the aperture lip.
29. [x] Ribbed tunnel rings with depth-based vertex shading.
30. [x] AO maps on hub, bezel, and steel.
31. [-] deferred. Textures are 1K or 512 from the startup quality tier and upload before reveal. KTX2 is not used; the maps are procedural canvases.
32. [x] Near plane 0.18, polygon offset on the rim, hinge clearance from the slab.

## C. Lighting reveal (33–48)
33. [x] PMREM studio softbox rig.
34. [x] Overhead spot on the bezel.
35. [x] Cool lower-left kicker.
36. [-] skipped: restraint (Thomas, 29 Dec). Specular sweep driven by wheel progress.
37. [-] skipped: restraint (Thomas, 29 Dec). Spoke glints come from the moving key light and env rotation, not a separate glint mesh.
38. [-] skipped: restraint (Thomas, 29 Dec). A warm crack strip and seam light start as a sliver, then widen with the door.
39. [-] skipped: restraint (Thomas, 29 Dec). A cheap additive light wedge widens with the door gap.
40. [-] skipped: restraint (Thomas, 29 Dec). Dust and two additive shaft planes run only on the high desktop tier. iPhone keeps the cheaper crack strip and wedge.
41. [-] skipped: restraint (Thomas, 29 Dec). Dust rotation is progress-driven on the high desktop tier only.
42. [-] skipped: restraint (Thomas, 29 Dec). Interior glow ramps from 35% to 75% of the open beat, without a yellow hotspot.
43. [x] Cheap blob contact shadow under the wheel.
44. [-] skipped: restraint (Thomas, 29 Dec). Door swing changes the seam, wedge, and chamber light. A separate shadow-map sweep stays off.
45. [x] ACES Filmic, exposure 1.12, clear colour `#0B0B0C` to match the page.
46. [-] skipped: restraint (Thomas, 29 Dec). CSS vignette plus fog and the dark clear colour melt the vault edges into the page.
47. [x] Dithering on dark steel, door face, and chamber materials.
48. [x] Shadow maps stay off. Lights are static or progress-driven intensities.

## D. Camera choreography, depth of field, shake, reflections (49–62)
49. [-] skipped: restraint (Thomas, 29 Dec). Camera holds while the wheel turns, with a 2% push-in.
50. [-] Unlock shake skipped: even 1.5px of camera shake reads as jank on iPhone.
51. [x] Forward glide starts at the midpoint of the door swing.
52. [-] skipped: restraint (Thomas, 29 Dec). Focal length moves from 38 mm to 46 mm during the glide.
53. [x] Camera stays on the centre axis. The iPhone lateral pan is gone so the poster stays centred. Mobile swing is 80°.
54. [-] skipped: restraint (Thomas, 29 Dec). Desktop vault sits slightly low, and the look-at eases toward a thirds offset during the glide.
55. [-] skipped: restraint (Thomas, 29 Dec). Fog falloff and a pre-blurred far tunnel, no post pass.
56. [-] Foreground door-edge blur skipped: a second blur layer costs fill rate.
57. [x] No screen-space reflections. Env map only.
58. [-] Floor reflection skipped: extra transparent plane. The light wedge is the cheaper spill.
59. [x] Camera Z follows one eased forward push. Lateral pan is gone.
60. [-] skipped: restraint (Thomas, 29 Dec). Look-at uses a lagged glide curve, separate from camera position.
61. [x] Reverse scroll retraces the same progress path.
62. [x] Near plane 0.18 keeps the glide from clipping the aperture.

## E. Haptics and sound-free tactility (63–70)
63. [x] `haptics.ts` feature-detects `navigator.vibrate`.
64. [x] 10 ms tick on a direct wheel tap only.
65. [x] Unlock pattern `[12, 40, 18]`.
66. [x] No haptics from passive scroll.
67. [x] iOS switch fallback on direct taps.
68. [x] Wheel tap advances one short scroll beat and fires a haptic.
69. [x] Haptics throttled to one per 60 ms.
70. [x] Unit test: helper never throws when the API is missing.

## F. Idle micro-motion and scroll scrub feel (71–82)
71. [-] Idle wheel sway skipped: it would keep the WebGL loop alive after scroll stops.
72. [x] `visibilitychange` pauses the vault live flag and the demand loop while the tab is hidden.
73. [x] A single small Scroll cue fades after the first scroll.
74. [x] Touch damping lambda is 17; wheel and trackpad use 19. Both sit inside 16–20 and use delta time.
75. [x] Curves are functions of progress, so reverse scrub matches forward.
76. [x] Damping settles instead of drifting.
77. [x] `html` and `body` stay `#0B0B0C` during overscroll.
78. [x] Stage uses `100svh` / `100dvh`; resize is debounced before remeasure.
79. [x] Damping uses frame delta, so 120 Hz stays continuous.
80. [x] No scroll hijacking and no `preventDefault`.
81. [x] Runway is 230 svh.
82. [x] “Skip to print” link jumps to the poster.

## G. Transition into the poster (83–90)
83. [x] Curtain opacity is `1 - smoothstep(0.76, 0.98, p)`.
84. [x] Hero fades on `smoothstep(0.78, 0.99, p)` with a 16 px rise and scale 0.985 to 1.
85. [x] Poster and below-fold images call `img.decode()` before the handoff.
86. [x] WebGL hides only at opacity 0.005 or below.
87. [x] Scroll-back resumes the canvas and ramps it in.
88. [-] skipped: restraint (Thomas, 29 Dec). Tunnel glow uses `#C4A46A`, matching the poster’s warm amber halo. A 3D poster plane sits in the tunnel and crossfades with the DOM print.
89. [-] skipped: restraint (Thomas, 29 Dec). Museum-glass sheen sweeps as the poster settles.
90. [x] Runway and product spacer heights stay static through the handoff.

## H. Loading and first frame (91–95)
91. [x] First paint is the dark stage, Noir Vault loader, and scroll cue.
92. [x] `compileAsync` / `compile` and `initTexture` run before reveal, with a 1.4 s compile ceiling so first paint cannot hang.
93. [x] Double-rAF then a 450 ms opacity fade on the canvas host and loader.
94. [-] deferred. Context loss is caught, a static vault fallback is shown, and restore clears it. The fallback is a CSS composition, not a captured framebuffer, so `preserveDrawingBuffer` stays off.
95. [x] Reduced motion jumps to the open poster.

## I. iPhone performance (96–100)
96. [-] deferred. Static vault parts are merged, the wheel barrel shares the spoke mesh, and bolts are instanced. Crack strip, wedge, and bolt bars add draws; shafts and dust stay off on iPhone.
97. [x] DPR is capped at 2. Quality tier is chosen once at startup.
98. [x] The shared rAF reads scroll once, uses cached layout, and does not set React state while painting acts 2–4. Sticky visibility still updates React state only when the bar shows or hides. The WebGL demand loop now rides that same drive.
99. [-] deferred. CDP traces and frame-time stats will be attached after the production rebuild of this pass.
100. [-] deferred. Cold-load recordings and keyframes will be attached after the production rebuild of this pass.

## Research ideas in this PR's sections

Haptics, typography below the vault, and checkout stay with the stacked product agent.

### Vault opening cinematic (1–16)
1. [x] Beats live in `choreography.ts` and `vault.ts`.
2. [-] skipped: restraint (Thomas, 29 Dec). Inner bolt bars retract on staggered progress windows.
3. [-] skipped: restraint (Thomas, 29 Dec). Door swing uses a heavy settle curve.
4. [x] Hinge barrels rotate with the door. A travelling pin highlight is omitted to save a draw.
5. [-] skipped: restraint (Thomas, 29 Dec). Warm crack strip and seam light widen with the door.
6. [-] skipped: restraint (Thomas, 29 Dec). Two additive shaft planes run on the high desktop tier only.
7. [-] skipped: restraint (Thomas, 29 Dec). 72 progress-driven dust points run on the high desktop tier only.
8. [-] A traced locking ring is skipped: thin retina lines shimmer and add a draw.
9. [-] skipped: restraint (Thomas, 29 Dec). Detent proximity lifts the sweep light so each click reads visually.
10. [x] Horizontal drag on the wheel advances unlock scroll without `preventDefault`.
11. [x] The chamber is a receding ribbed tunnel.
12. [x] Unlock, swing, and reveal keep separate progress ranges on a 230 svh runway.
13. [-] glTF rebuild skipped: the vault stays procedural, with no mid-scroll model load.
14. [-] skipped: restraint (Thomas, 29 Dec). Contact darkening is a baked blob and AO, not a shadow map.
15. [x] Reverse scroll retraces the same curves.
16. [x] Studio staging uses dark-gallery softboxes, without copying a portfolio style.

### Scroll smoothness and performance on iPhone (17–34)
17. [x] One rAF loop reads scroll and paints vault, craft, and progress.
18. [x] Native scroll plus one progress damp. Lenis stays off.
19. [x] iPhone keeps native touch momentum.
20. [-] Desktop Lenis skipped: a second smoothing stage adds lag.
21. [x] Damping uses clamped delta time.
22. [x] Layout is measured on resize, not inside the paint loop.
23. [x] Opacity, transforms, and CSS variables write only when the value changes.
24. [x] Demand rendering continues through the damping tail.
25. [x] `compileAsync` / `compile` run before reveal.
26. [-] deferred. Procedural maps yield between canvases on the main thread. A worker is not used.
27. [x] DPR is capped at 2 and never changed mid-scroll.
28. [x] Quality tier is chosen once at startup.
29. [-] KTX2 skipped: maps are procedural canvases uploaded before reveal.
30. [-] Draco skipped: there is no glTF vault.
31. [x] The vault loop pauses after the stage hides and resumes on scroll-back.
32. [-] deferred. Frame-time proof is collected after rebuild. This VM uses software GL.
33. [-] deferred. Static parts are merged and bolts are instanced. Draw calls sit above 18 because of the crack, wedge, and bars.
34. [-] deferred. The tunnel poster crossfades with the DOM print. Pixel-lock to the DOM box is approximate.

### Materials and lighting (35–48)
35. [x] Door anisotropy is vertical; wheel anisotropy is circular.
36. [x] Studio reflections come from long softbox panels.
37. [x] AO maps darken hub, bezel, and steel crevices.
38. [x] Wear and scratches are baked into the metal maps.
39. [x] Lathe and steel maps include fine roughness breakup.
40. [-] skipped: restraint (Thomas, 29 Dec). A progress-driven highlight sweeps the face as the wheel turns.
41. [-] skipped: restraint (Thomas, 29 Dec). Museum-glass sheen stays on the DOM poster. The 3D plane stays uncoated to keep the handover cheap.
42. [-] skipped: restraint (Thomas, 29 Dec). One dark ground, CSS vignette, and a faint static grain.
43. [-] Iridescence skipped: colour shift on trim reads as noise at this scale.
44. [x] ACES Filmic is the only tone map.
45. [-] skipped: restraint (Thomas, 29 Dec). Chamber light warms the tunnel poster. A separate gallery spot is omitted.
46. [x] Shadows stay baked or blob-based.
47. [-] glTF viewer skipped: there is no exported vault model.
48. [x] Canvas clear colour matches the page `#0B0B0C`.

### Camera and postprocessing (49–60)
49. [-] skipped: restraint (Thomas, 29 Dec). Camera pans and follows a Catmull-Rom Z path.
50. [-] A visual camera-rig tool is not part of the runtime.
51. [-] skipped: restraint (Thomas, 29 Dec). Camera motion is a pure function of damped progress.
52. [-] skipped: restraint (Thomas, 29 Dec). Focal length moves from 38 mm to 46 mm with the dolly.
53. [-] Depth of field skipped: no post pass.
54. [-] EffectComposer skipped for iPhone fill rate.
55. [-] SMAA skipped: MSAA stays on, no post AA.
56. [-] Bloom skipped: no post pass.
57. [-] skipped: restraint (Thomas, 29 Dec). CSS vignette and static grain replace a post grain pass.
58. [x] The camera glides through the aperture after the door opens.
59. [x] iPhone camera stays centred on one forward push. The lateral hinge pan is gone.
60. [-] Runtime quality switching skipped: the tier never changes mid-scroll.

### Loader and first frame (61–70)
61. [x] A dark Noir Vault loader stays up until the first real frame.
62. [x] The loader is binary ready/not-ready, not a percentage bar.
63. [x] The loader and canvas fade in over 450 ms after the first frame.
64. [-] A wordmark light-sweep intro is skipped so first paint stays still.
65. [x] The poster image is decoded before the handoff.
66. [x] The VaultScene chunk starts loading with the opening.
67. [x] Compile then one hidden render warms the first visible frame.
68. [x] Fonts are requested before the handoff.
69. [x] The loader stays calm and dark. There is no 2D door stand-in.
70. [x] Reduced motion skips straight to the poster.

### Poster handover
83. [-] skipped: restraint (Thomas, 29 Dec). A 3D poster plane sits in the tunnel and crossfades with the DOM print. Framing is matched by composition, not a per-frame DOM lock.
