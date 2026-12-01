# Scrap Empire — Phase 1.1: Asset Normalization & Visual Quality

Phase 1 is complete.

Continue working within the existing project architecture. Follow CLAUDE.md and read only the documentation relevant to this task.

The developer has approved the following decisions:

- One world unit equals one meter.
- Original third-party assets must remain unchanged.
- Deterministic programmatic recoloring of existing artist-created texture atlases is allowed.
- Generative AI graphical assets remain prohibited.
- Blender and Blender MCP must not be used.
- The target visual style remains Stylized Industrial Low Poly 3D.

## 1. World scale normalization

Implement a consistent world measurement system.

1 Three.js world unit = 1 meter.

Inspect the actual dimensions of imported models using bounding boxes and existing transforms.

Account for differences between:

- Kenney.
- Anker's Assets.
- Quaternius.

Do not blindly assume that every asset within a library uses the same scale.

Create reusable asset metadata for:

- Original dimensions.
- Normalized dimensions.
- Scale factor.
- Rotation correction.
- Ground offset.
- Pivot correction.
- Individual model overrides.

Use realistic but stylized reference dimensions:

- Passenger car: approximately 4.5 × 1.8 × 1.5 meters.
- SUV: approximately 4.8 × 2 × 1.9 meters.
- Truck: approximately 8 × 2.5 × 3.5 meters, depending on vehicle type.
- 20-foot shipping container: approximately 6.06 × 2.44 × 2.59 meters.
- Standard Euro pallet: 1.2 × 0.8 meters.
- Industrial barrel: approximately 0.58 meters in diameter.
- Fence: approximately 2 meters high.
- Human character reference height: 1.75 meters.
- Conveyor width: approximately 0.8–1.5 meters, depending on equipment type.

These dimensions are references, not instructions to distort every model into identical proportions.

Preserve original proportions.

Use uniform scaling wherever possible.

Preserve component hierarchies and animations.

Normalize ground contact without modifying source geometry.

Ensure that vehicles, buildings, machinery and props look proportional when placed together.

## 2. Texture atlas recoloring

The original purple and blue Kenney industrial palette conflicts with the approved Scrap Empire art direction.

Implement deterministic programmatic recoloring of the original texture atlases.

This is a conventional modification of human-created assets, not generative AI image creation.

Requirements:

- Inspect actual texture atlas files.
- Identify existing palette colors.
- Identify which colors are used by which types of assets.
- Preserve original UV coordinates.
- Preserve original geometry.
- Preserve original alpha channels.
- Preserve texture dimensions.
- Preserve animation compatibility.
- Preserve appropriate texture filtering and color-space handling.
- Do not recolor glass, rubber, lights or other unrelated components accidentally.
- Account for colors shared by multiple objects.
- Do not apply a global color replacement blindly.

Create separate derived atlas variants when different equipment groups require different color mappings.

Use explicit, reproducible color mapping configurations.

Approved target palette:

- Industrial Yellow: #F4B334
- Industrial Orange: #E67B35
- Graphite: #39454E
- Steel: #A4B1BA
- Concrete: #C3B39B
- Asphalt: #68717A
- Rust: #A26945
- Vegetation: #799653

Do not force every object to use yellow or orange.

Use yellow and orange primarily for machinery and moving industrial components.

Use neutral steel and graphite for structural elements.

Preserve vehicle color variety.

Do not use generative AI.

Do not modify the original atlas files.

Store derived textures separately and document the original artist, source asset, license and modification method.

If a specific atlas cannot be recolored safely without affecting unrelated components, document the limitation and use a separate derived variant or retain the original material.

## 3. Asset Lab improvements

Extend the existing Asset Lab only where required to support this task.

Add or improve:

- Original versus normalized dimensions.
- Original versus styled texture comparison.
- Palette variant selection.
- Scale override preview.
- Reset to original configuration.

Preserve the existing keyboard shortcut for original/styled comparison.

Do not rebuild the editor from scratch.

Do not turn Asset Lab into a general-purpose 3D editor.

## 4. Demo Yard visual improvements

Improve the existing demonstration scrapyard.

The desired result should feel like a polished, miniature industrial environment rather than a random collection of low-poly assets.

Improve:

- Consistent object scale.
- Spatial composition.
- Vehicle parking and scrap storage areas.
- Equipment placement.
- Industrial color consistency.
- Ground materials.
- Road markings, if appropriate.
- Concrete and asphalt transitions.
- Visual separation between functional areas.
- Shadows.
- Lighting.
- Camera framing.
- Environmental details.

Avoid:

- Randomly scattered objects.
- Excessive decoration.
- Inconsistent colors.
- Unrealistic object intersections.
- Excessively dark shadows.
- Overly saturated materials.
- Large empty areas without purpose.
- Objects obscuring important gameplay areas.

Keep sufficient free space for future gameplay interactions.

Do not introduce actual gameplay yet.

## 5. Lighting and materials

Refine the existing Industrial Daylight and Premium Stylized presets.

The target appearance:

- Warm directional sunlight.
- Soft shadows.
- Natural ambient lighting.
- Visible object volume.
- Controlled contrast.
- Slightly glossy painted machinery.
- Matte concrete and asphalt.
- Appropriate metallic appearance.
- Clear vehicle silhouettes.
- Vibrant but controlled colors.

Do not add expensive post-processing effects unless justified by measurable visual improvement.

Preserve mobile performance as a future requirement.

## 6. Camera corrections

Fix the known Demo Yard camera issues:

- The crane is partially cropped.
- Direct URL navigation produces a slightly different camera framing from tab navigation.

Requirements:

- Deterministic initial camera position.
- Deterministic initial camera target.
- Consistent framing regardless of navigation method.
- All important objects visible.
- Correct behavior after viewport resizing.
- Orthographic isometric game camera.

The demonstration scene must open in the same visual state every time.

## 7. Asset provenance

Update docs/ASSET_CREDITS.md.

Known issues from Phase 1:

- Kenney human-authorship evidence is not recorded.
- Anker's license is stated on the original itch.io page but is missing from the downloaded archive.
- Quaternius was downloaded from itch.io, while the specification references quaternius.com.
- No-AI statements have not been archived.

Do not invent missing evidence.

Record known original author URLs and actual download sources.

Record which evidence requires manual verification by the developer.

Document all derived texture atlases as modifications of existing human-created assets.

Do not mark unverified assets as fully approved for production.

## 8. Reproducible testing

The existing browser verification script is stored in a temporary directory.

Move or recreate the relevant checks inside the repository so that future development phases can repeat them.

Keep the testing implementation lightweight.

Verify:

- Asset manifest loading.
- GLB loading.
- FBX loading.
- Model switching.
- Original/styled switching.
- Texture atlas variants.
- Scale normalization.
- Demo Yard navigation.
- Deterministic camera framing.
- Renderer resource disposal.
- Browser console errors.
- Type checking.
- Production Asset Lab build.

Do not introduce a large testing framework if the current tooling is sufficient.

Do not claim that headless Chrome results prove real GPU or mobile performance.

## 9. Visual screenshots

Save visual verification screenshots in a predictable local project directory instead of temporary directories.

Suggested directory:

    artifacts/visual-review/phase-1.1/

Provide the following screenshots at the same resolution:

1. Original Demo Yard.
2. Styled Demo Yard.
3. Industrial Daylight preset.
4. Premium Stylized preset.
5. Original industrial machinery.
6. Recolored industrial machinery.
7. Original vehicle.
8. Styled vehicle.

For comparison screenshots, keep camera, object placement and resolution consistent.

Use approximately 1920 × 1080 where practical.

Do not generate promotional images with AI.

All screenshots must come from the actual Three.js scene.

Do not commit generated screenshots automatically.

## 10. Restrictions

- No Blender.
- No Blender MCP.
- No generative AI graphics.
- No new external asset libraries.
- No gameplay implementation.
- No economy implementation.
- No advertising SDKs.
- No multiplayer.
- No unrelated refactoring.
- No unnecessary dependencies.
- No modification of original asset files.
- No automatic Git commit.
- No speculative production systems.

Keep token consumption reasonable.

Focus exclusively on scale consistency, visual quality, texture recoloring and reproducible verification.

## 11. Completion report

Provide a concise report in Russian:

1. Implemented world scale system.
2. Scale corrections by library.
3. Individual asset overrides.
4. Texture atlas recoloring approach.
5. Derived texture files.
6. Visual improvements.
7. Camera fixes.
8. Asset provenance status.
9. Test results.
10. Build results.
11. Screenshot paths.
12. Remaining limitations.
13. Files created and changed.
14. Current Git working tree status.
15. Recommended next step.

Do not proceed to Phase 2 without developer approval.

Implement the requested changes rather than only describing a plan.