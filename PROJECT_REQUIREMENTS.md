# SCRAP EMPIRE — PROJECT REQUIREMENTS, LESSONS LEARNED AND DEVELOPMENT STANDARDS

## 1. Project context

We are developing Scrap Empire, a commercially viable browser-based and mobile-friendly 3D scrapyard management, recycling, factory automation and tycoon game.

The game is being developed by a solo developer with AI-assisted programming.

Our previous project, Bumper Logic, revealed significant problems related to player retention, gameplay depth, advertising, save reliability, platform moderation and development efficiency.

These mistakes must not be repeated in Scrap Empire.

Treat this document as a set of permanent project requirements, not temporary recommendations.

## 2. Lessons learned from Bumper Logic

Historical metrics from different testing periods:

| Metric | Result |
|---|---:|
| Bounce Rate | 76% |
| Day 1 Retention | 0.85% |
| Average Play Time before gameplay improvements | 3:15 |
| Playgama Sandbox target | 5:00 |
| Positive ratings | Approximately 82% |
| Time before first advertisement before AdFix | 51 seconds |
| Advertisement interval before AdFix | 45 seconds |
| Players leaving after advertisement | 47.4% |

After gameplay improvements in version 0.4.0, reported metrics included:

- Average Play Time: 4:34.
- Qualifying Plays: 660/100.
- Ad Shows per Play: 1.20/0.30.

These are historical reference metrics from different testing periods, not independently verified current statistics.

The improvement in play time coincided with gameplay and advertising changes. Do not assume that any single change caused the improvement.

Major lessons:

- Hundreds of levels do not guarantee engaging gameplay.
- Positive ratings do not necessarily translate into retention.
- Visual quality alone does not guarantee commercial success.
- Repetitive mechanics cause players to lose interest.
- Early and frequent advertisements can negatively affect retention.
- Losing saved progress destroys player trust.
- Large amounts of content should not be developed before validating the core gameplay loop.
- Paid traffic should not be purchased before validating retention.
- Repeated low-quality platform submissions can damage the developer account.

## 3. Project objectives

Scrap Empire must prioritize:

1. Engaging gameplay.
2. Satisfying visual interactions.
3. Meaningful progression.
4. Gameplay variety.
5. Reliable persistence.
6. High performance.
7. Mobile compatibility.
8. Commercial viability.
9. Maintainable architecture.
10. Efficient development with minimal unnecessary AI token consumption.

Do not prioritize content quantity over quality.

## 4. Gameplay design philosophy

The game must not become a generic idle clicker where the player repeatedly presses buttons to increase numerical values.

The player must experience meaningful changes in gameplay as the business grows.

The core gameplay loop:

Receive vehicles → inspect vehicles → dismantle valuable components → crush remaining bodies → recycle materials → sell resources → purchase equipment → automate production → expand the business.

The central gameplay philosophy:

**Automate the work that the player previously performed manually.**

Three major pillars:

- Destruction: satisfying dismantling, crushing and recycling.
- Automation: building and optimizing production systems.
- Progression: transforming a small scrapyard into an industrial empire.

Every major upgrade should introduce at least one meaningful improvement:

- New gameplay mechanic.
- New equipment.
- New production process.
- New strategic decision.
- New resource.
- New interaction.
- New automation capability.
- Visible changes to the environment.

Avoid progression based exclusively on percentage increases.

## 5. Gameplay progression

The following progression timings are initial hypotheses and must be validated through playtesting.

### First 0–5 minutes

- Receive the first vehicle.
- Inspect its condition.
- Remove valuable parts.
- Sell the first components.
- Earn the first money.
- Experience the first satisfying destruction interaction.

### 5–15 minutes

- Unlock mechanical equipment.
- Introduce a hydraulic crusher.
- Introduce vehicle transportation.
- Unlock the first employee or automation mechanism.
- Reduce repetitive manual tasks.

### 15–30 minutes

- Introduce conveyor belts.
- Introduce material sorting.
- Introduce multiple resource types.
- Introduce automated production chains.
- Create meaningful equipment placement decisions.

### 30–60 minutes and beyond

- Expand the scrapyard.
- Introduce industrial contracts.
- Introduce logistics.
- Unlock recycling technologies.
- Introduce smelting and manufacturing.
- Optimize production chains.
- Manage multiple interconnected systems.

Do not implement the entire progression before validating the initial gameplay experience.

## 6. First-time user experience

The first minutes of gameplay are critical.

Requirements:

- Minimize loading time.
- Avoid unnecessary introductory screens.
- Avoid forced registration.
- Avoid long text-based tutorials.
- Introduce gameplay through interaction.
- Give the player meaningful control immediately.
- Provide clear visual feedback.
- Make the first reward easy to understand.
- Make the next objective obvious.
- Gradually introduce complexity.
- Avoid overwhelming players with interface elements.
- Avoid unnecessary waiting.
- Avoid repetitive clicking.

Initial design targets:

- First meaningful interaction within 10 seconds after gameplay becomes available.
- First reward within 30–60 seconds.
- First satisfying destruction interaction within the first two minutes.
- First meaningful upgrade within the first five minutes.

These are design targets, not fixed requirements that override gameplay quality.

## 7. Internal performance and retention targets

Initial internal targets:

| Metric | Target |
|---|---:|
| Average Play Time | 15–30 minutes |
| Bounce Rate | Below 35% |
| Day 1 Retention | Above 15% |
| Players leaving after advertisement | Below 15% |
| Positive ratings | Above 90% |

These are aspirational product targets, not guaranteed results or official requirements of every publishing platform.

Define each metric precisely before collecting data.

Do not artificially increase session duration through forced waiting, unnecessary timers, misleading analytics or automatic interactions.

The objective is genuine engagement.

## 8. Advertising architecture

Advertising must be implemented as an independent, platform-aware service.

Never integrate advertising directly into gameplay logic.

Suggested architecture:

    src/services/ads/
      AdManager.ts
      AdPolicy.ts
      AdState.ts
      AdTypes.ts
      providers/
        PlaygamaProvider.ts
        GameMonetizeProvider.ts
        CrazyGamesProvider.ts
        MockProvider.ts

Adapt this structure to the existing project architecture.

Do not implement production platform adapters until required.

### Core advertising requirements

- Only one advertisement request can be active at a time.
- Prevent concurrent advertisement requests.
- Prevent duplicate requests.
- Prevent duplicate rewards.
- Prevent automatic advertisement loops.
- Track advertisement lifecycle events.
- Handle SDK initialization.
- Handle SDK errors.
- Handle advertisement unavailability.
- Handle unexpected callbacks.
- Handle missing callbacks.
- Implement reasonable timeout and recovery behavior.
- Pause gameplay during advertisements.
- Pause relevant simulation timers during advertisements.
- Pause or mute game audio during advertisements.
- Restore gameplay safely after advertisements.
- Save game progress before advertisement playback.
- Never reset player progress after an advertisement.
- Rewarded advertisements must be initiated voluntarily by the player.
- Grant rewards only after successful completion according to the provider's contract.
- Make reward transactions idempotent.

### Platform-specific advertising policies

Do not assume that all publishing platforms use the same advertising requirements.

Each platform must have an independent configuration.

Historical Playgama configuration from Bumper Logic:

- First interstitial advertisement: no earlier than 300 seconds.
- Subsequent interstitial advertisements: minimum 180 seconds between advertisements.

These are historical configuration values, not automatically authoritative platform requirements.

GameMonetize previously communicated a different expectation involving the first Quick Play interaction.

Before implementing a production integration:

- Verify current official platform documentation.
- Verify SDK requirements.
- Verify advertisement placement rules.
- Verify initialization requirements.
- Verify rewarded advertisement behavior.
- Verify platform-specific persistence APIs.

Do not invent platform requirements.

### Advertisement placement philosophy

Advertisements should appear at natural gameplay boundaries, when permitted by the platform.

Never intentionally interrupt:

- Vehicle dismantling.
- Vehicle crushing.
- Active equipment interaction.
- Resource collection.
- Tutorial instructions.
- Important player decisions.
- Construction placement.
- Critical transactions.

Do not introduce production advertisements during initial gameplay prototyping.

Use a mock provider for development and testing.

## 9. Save system and persistence

The previous project experienced progress loss, unexpected restarts and inconsistent behavior on mobile browsers.

Scrap Empire must be designed to recover from unexpected interruptions.

Persistence is a core architectural requirement.

Suggested structure:

    src/services/save/
      SaveManager.ts
      SaveStorage.ts
      SaveValidator.ts
      SaveMigration.ts
      SaveTypes.ts
      adapters/
        IndexedDBAdapter.ts
        LocalStorageAdapter.ts
        PlatformStorageAdapter.ts

Adapt the implementation to the existing architecture.

### Save requirements

- Periodic automatic saves.
- Checkpoint saves.
- Save after important transactions.
- Save after purchases.
- Save after equipment placement.
- Save after construction.
- Save after resource sales.
- Save after unlocking new equipment.
- Save before advertisements.
- Attempt to save when document visibility changes.
- Handle page refresh.
- Handle browser tab closure.
- Handle mobile browser suspension.
- Handle operating system interruptions.
- Restore after unexpected page reloads.
- Restore after advertisement-related interruptions.
- Preserve the last known valid save.
- Maintain backup save data.
- Validate saved data.
- Version the save format.
- Support save migrations.
- Handle corrupted saves gracefully.
- Handle storage failures gracefully.

Do not rely exclusively on page unload events. Mobile browsers may terminate pages without delivering these events.

Do not assume that IndexedDB or LocalStorage will always be available.

Provide storage failure detection and platform-specific alternatives where appropriate.

### Data integrity

All important economic transactions must have unique identifiers.

Protect against:

- Double rewards.
- Duplicate purchases.
- Duplicate resource sales.
- Duplicate production output.
- Negative balances caused by race conditions.
- Resources disappearing after reload.
- Partial transactions.
- Invalid save states.

Use transactional or equivalent consistent state updates.

Never silently overwrite valid saved progress with corrupted or default data.

If a save cannot be restored, attempt recovery from the previous valid checkpoint.

### Persistent game state

The save system must eventually support:

- Player balance.
- Vehicles.
- Inventory.
- Resources.
- Equipment.
- Equipment upgrades.
- Equipment positions.
- Building positions.
- Employees.
- Production chains.
- Unlocked technologies.
- Active contracts.
- Tutorial progression.
- Game settings.
- Reward transaction history.
- Production progress.

Persist authoritative gameplay state, not Three.js scene objects.

Reconstruct the visual scene from saved gameplay state.

## 10. Analytics architecture

Implement an independent analytics abstraction early in development.

Suggested structure:

    src/services/analytics/
      AnalyticsManager.ts
      AnalyticsEvents.ts
      SessionTracker.ts
      AnalyticsTypes.ts
      providers/
        DebugAnalyticsProvider.ts
        PlatformAnalyticsProvider.ts

Analytics must not be tightly coupled to gameplay logic or a specific platform.

Analytics failures must never prevent normal gameplay.

### Core events

- game_launched
- loading_started
- loading_completed
- loading_failed
- game_started
- session_started
- session_heartbeat
- session_ended
- tutorial_started
- tutorial_step_completed
- tutorial_completed
- tutorial_skipped
- vehicle_received
- vehicle_inspected
- vehicle_dismantling_started
- vehicle_part_removed
- vehicle_dismantled
- vehicle_crushed
- resource_collected
- first_sale_completed
- sale_completed
- upgrade_purchased
- machine_unlocked
- machine_placed
- automation_started
- employee_hired
- area_unlocked
- contract_started
- contract_completed
- ad_requested
- ad_started
- ad_completed
- ad_failed
- rewarded_ad_completed
- reward_granted
- save_completed
- save_failed
- checkpoint_restored
- storage_unavailable
- game_error
- performance_issue

Use consistent naming and typed event payloads.

Define events before implementation.

Avoid collecting unnecessary personal information.

Any external analytics provider must comply with applicable privacy requirements and platform policies.

### Session tracking

Track separately:

- Total session duration.
- Active gameplay duration.
- Loading duration.
- Advertisement duration.
- Background tab duration.
- Paused duration.
- Idle duration.
- Active production observation.
- Meaningful player interactions.

Do not automatically count every second of an open browser tab as active gameplay.

Do not automatically classify a player as inactive simply because they are watching equipment or automated production.

Use visibility state, focus state, simulation state, interaction history and periodic heartbeats to improve measurement.

Account for the fact that the final session event may never be delivered.

### Funnel analysis

The analytics architecture must support measuring:

1. Game launched.
2. Loading completed.
3. Gameplay started.
4. First interaction.
5. First vehicle received.
6. First component removed.
7. First sale.
8. First vehicle crushed.
9. First upgrade.
10. First automation.
11. First advertisement.
12. Return session.

Identify where players leave before introducing unnecessary new content.

## 11. Visual direction

The approved visual direction is:

**Stylized Industrial Low Poly 3D.**

Characteristics:

- Isometric orthographic camera.
- Stylized industrial environments.
- Colorful vehicles.
- Massive industrial machinery.
- Clear object silhouettes.
- Saturated but controlled colors.
- Soft shadows.
- Pleasant lighting.
- Matte and semi-gloss materials.
- Industrial details.
- Rounded or beveled edges where available.
- A miniature, visually coherent industrial world.

Avoid:

- Generic AI-generated visual aesthetics.
- Photorealistic graphics.
- Excessively dark environments.
- Inconsistent asset styles.
- Random color combinations.
- Unnecessary visual noise.
- Excessive post-processing.
- Heavy geometry that harms mobile performance.

### Color palette

Industrial machinery:

- Yellow: #F4B334
- Orange: #E67B35
- Graphite: #39454E
- Steel: #A4B1BA

Environment:

- Concrete and ground: #C3B39B
- Asphalt: #68717A
- Rust: #A26945
- Vegetation: #799653

Treat these colors as the initial art direction. Refine them through actual rendering and visual testing.

## 12. Mandatory human-created asset policy

This is a strict project requirement.

All third-party visual assets must have verifiable human authorship.

Do not use:

- AI-generated 3D models.
- AI-generated illustrations.
- AI-generated textures.
- AI-generated game icons.
- AI-generated promotional artwork.
- AI-generated character designs.
- AI-generated music.
- AI-generated sound effects.

AI-assisted programming is allowed.

Ordinary programmatic rendering, geometric primitives, material configuration, particle systems and procedural effects are allowed as engineering tools under developer direction.

Do not use these techniques to misrepresent the origin of assets.

Prefer:

- Human-created game assets.
- CC0-licensed assets.
- Assets with documented commercial-use permissions.
- Authors with an established portfolio.
- Authors with explicit No AI statements.
- Original asset publications that predate modern generative AI.

A commercial license does not prove human authorship.

Human authorship does not automatically grant commercial-use rights.

Verify both independently.

If the origin or license of an asset is uncertain, do not include it in the production game until verified.

## 13. Approved asset libraries

The developer has already downloaded the following six asset packs:

### Kenney Factory Kit

https://kenney.nl/assets/factory-kit

Purpose:

- Industrial equipment.
- Conveyor belts.
- Factory components.
- Machinery.
- Production infrastructure.

### Kenney Car Kit

https://kenney.nl/assets/car-kit

Purpose:

- Vehicles.
- Wheels.
- Vehicle components.
- Vehicle variations.
- Dismantling gameplay.

### Kenney City Kit Industrial

https://kenney.nl/assets/city-kit-industrial

Purpose:

- Warehouses.
- Industrial buildings.
- Factories.
- Industrial structures.

### Kenney Building Kit

https://kenney.nl/assets/building-kit

Purpose:

- Garage construction.
- Walls.
- Doors.
- Modular buildings.
- Workshops.

### Anker's Low Poly Construction Pack

https://ankersassets.itch.io/low-poly-construction-pack

Purpose:

- Construction equipment.
- Tools.
- Containers.
- Industrial props.
- Construction materials.

### Quaternius Cars Pack

https://quaternius.com/packs/cars.html

Purpose:

- Additional vehicle models.
- Vehicle variety.

Inspect the actual downloaded files before assuming that specific models, animations, formats or individually removable vehicle components are included.

Additional asset libraries may only be introduced after verification and developer approval.

## 14. Asset provenance and license management

Create and maintain:

    docs/ASSET_CREDITS.md

For every third-party asset pack or individual asset used in the production game, record:

- Asset name.
- Author.
- Original download URL.
- License.
- License file location.
- Commercial-use permission.
- Attribution requirements.
- Modification permissions.
- Redistribution restrictions.
- Evidence of human authorship.
- Evidence URL, if available.
- Original publication date, if available.
- Local file path.
- Project usage.
- Verification status.

Do not invent missing metadata.

Do not label an asset as verified without evidence.

Preserve original license files.

The original downloaded asset library must remain unchanged.

Keep original assets separate from production assets.

Only include assets actually used by the game in production builds.

## 15. Asset Lab

Before developing large gameplay environments, build or maintain Scrap Empire Asset Lab as an internal browser-based tool.

Purpose:

- Inspect downloaded models.
- Compare assets.
- Select production assets.
- Preview materials.
- Establish consistent visual styling.
- Reduce dependence on Blender.

Required functionality:

- Asset library browser.
- Asset categories.
- Search.
- Model preview.
- Model rotation.
- Zoom.
- Orthographic camera.
- Perspective camera.
- Isometric camera preset.
- Auto-centering.
- Grid.
- Ground plane.
- Model scale controls.
- Material inspection.
- Base color configuration.
- Roughness configuration.
- Metalness configuration.
- Lighting controls.
- Shadow controls.
- Background configuration.
- Reset original materials.
- Save visual presets.
- Identify available animation clips.
- Inspect model hierarchy.
- Inspect separately accessible components.

Load models on demand.

Do not load the entire asset library into GPU memory simultaneously.

Dispose of unused resources correctly.

Preserve original model geometry and materials.

Do not assume that every vehicle has separately accessible doors, wheels, engines or other components. Inspect the actual model hierarchy.

## 16. Rendering architecture

Use Three.js for rendering.

Preferred technologies, subject to existing project structure:

- TypeScript.
- Vite.
- React.
- Three.js.
- React Three Fiber.
- Drei.
- Zustand.

Do not unnecessarily replace working technologies or introduce dependencies without justification.

Prefer GLB and glTF for production assets.

Use FBX or OBJ only when necessary.

Build reusable material configurations for:

- Vehicle paint.
- Industrial painted metal.
- Steel.
- Aluminium.
- Copper.
- Rubber.
- Concrete.
- Asphalt.
- Rust.
- Glass.
- Wood.

Create a consistent lighting system.

Use:

- Directional lighting.
- Hemisphere or ambient lighting.
- Environment reflections when appropriate.
- Optimized shadows.
- Consistent tone mapping.
- Appropriate color management.

Advanced rendering effects must be optional and performance-aware.

Do not enable expensive effects simply because they are available.

The objective is high perceived visual quality with lightweight geometry.

## 17. Blender and AI token efficiency

The developer previously experienced excessive AI token consumption while creating models through Blender MCP.

Therefore:

- Do not use Blender MCP unless explicitly requested.
- Do not automatically generate 3D models in Blender.
- Do not repeatedly inspect Blender scenes through screenshots.
- Do not remodel existing assets unnecessarily.
- Prefer downloaded human-created models.
- Prefer direct Three.js integration.
- Prefer reusable materials.
- Prefer reusable animation systems.
- Prefer straightforward engineering solutions.
- Prefer simple geometry for missing mechanical components.
- Avoid unnecessary model conversions.

For example, a hydraulic press may be assembled from existing human-created industrial components and basic geometric primitives.

Animate machinery using transforms when possible.

Avoid real-time metal deformation physics until gameplay requirements justify the complexity.

Use predefined visual states, component transformations or other optimized techniques where appropriate.

### General token efficiency

- Inspect relevant files, not the entire repository repeatedly.
- Reuse previously documented project decisions.
- Avoid unnecessary terminal commands.
- Avoid unnecessary screenshots.
- Avoid repeatedly reading unchanged large files.
- Avoid unnecessary dependency installation.
- Avoid large speculative implementations.
- Work in small, measurable phases.
- Preserve important architectural decisions in documentation.
- Update documentation when architectural decisions change.
- Do not repeatedly explain already established requirements.
- Do not perform unrelated refactoring.
- Report concise results.

## 18. Mobile and browser compatibility

Scrap Empire is intended for desktop and mobile browsers.

Test relevant environments:

- Chrome desktop.
- Safari desktop.
- Firefox desktop.
- Chrome Android.
- Safari iOS.
- Supported publishing-platform WebViews and iframe environments.

Requirements:

- Mouse input.
- Touch input.
- Responsive interface.
- Correct canvas resizing.
- Correct camera behavior.
- Appropriate device pixel ratio.
- Safe-area support where required.
- Correct behavior after orientation changes.
- Background tab handling.
- Page visibility handling.
- Audio interruption handling.
- WebGL context loss handling.
- Save restoration after browser suspension.
- Correct behavior inside supported iframe environments.

Do not assume desktop functionality guarantees mobile functionality.

## 19. Performance requirements

Performance must be considered from the first prototype.

Implement appropriate optimization techniques when justified:

- Lazy asset loading.
- Asset caching.
- Geometry reuse.
- Material reuse.
- Instanced meshes.
- Texture atlases.
- Optimized texture sizes.
- Frustum culling.
- Adaptive rendering quality.
- Configurable shadow resolution.
- Configurable device pixel ratio.
- Appropriate object pooling.
- Resource disposal.
- Optimized particle systems.

Avoid excessive React re-renders.

Avoid unnecessary per-frame allocations.

Avoid updating all game objects every frame when event-based or lower-frequency updates are sufficient.

Separate game simulation from rendering where appropriate.

Automated production must remain efficient as the number of machines increases.

Initial performance targets:

- Aim for 60 FPS on typical desktop devices.
- Aim for stable playable performance on mobile devices.
- Provide reduced visual quality settings where necessary.
- Minimize initial download size.
- Avoid loading unused models.
- Avoid unnecessary runtime dependencies.

Validate performance through measurement rather than assumptions.

## 20. Game architecture

Separate major systems by responsibility.

Suggested architecture:

    src/
      core/
      game/
        state/
        systems/
        economy/
        production/
        vehicles/
        machinery/
        inventory/
        construction/
        progression/
      rendering/
        materials/
        lighting/
        animations/
        particles/
      assets/
      services/
        ads/
        analytics/
        save/
        audio/
        platform/
      ui/
      config/
      types/
      utils/

This is a proposed organization, not an instruction to restructure an existing working project blindly.

Important architectural principles:

- Gameplay state must be independent of rendering.
- Three.js objects must not be authoritative gameplay state.
- Economic transactions must be consistent.
- Simulation must not depend exclusively on frame rate.
- Platform integrations must be isolated.
- Game logic must not depend directly on advertising SDKs.
- Analytics must not block gameplay.
- Persistence must not depend on rendering.
- Configuration values must be centralized.
- Avoid hardcoded gameplay balance values throughout the codebase.
- Keep code modular and testable.
- Avoid premature overengineering.

## 21. Quality assurance and testing

The project must include testing from early development.

Prioritize tests for:

### Economy

- Purchases.
- Sales.
- Resource consumption.
- Resource production.
- Inventory limits.
- Invalid transactions.
- Duplicate transactions.
- Balance consistency.

### Save system

- Normal save and load.
- Page refresh.
- Corrupted saves.
- Missing saves.
- Interrupted saves.
- Save migrations.
- Storage unavailable.
- Backup recovery.
- Duplicate rewards after restore.

### Advertising

- Advertisement success.
- Advertisement unavailable.
- SDK failure.
- Duplicate callbacks.
- Missing callbacks.
- Advertisement timeout.
- Gameplay pause.
- Gameplay resume.
- Reward completion.
- Duplicate reward protection.
- Page refresh during advertisement.
- Save restoration after advertisement.

### Gameplay

- Tutorial progression.
- Vehicle delivery.
- Vehicle inspection.
- Vehicle dismantling.
- Vehicle destruction.
- Equipment purchases.
- Equipment placement.
- Production chains.
- Resource transfers.
- Automation.
- Progression unlocks.

### Browser compatibility

- Desktop browsers.
- Mobile browsers.
- Touch controls.
- Screen resizing.
- Background suspension.
- Context loss.
- Session restoration.
- Platform iframe integration.

Use unit, integration and browser tests where appropriate.

Do not add unnecessary testing frameworks without inspecting existing project dependencies.

## 22. Platform moderation and release policy

The previous project was rejected by CrazyGames and GameMonetize.

GameMonetize specifically communicated:

- Fully AI-generated games are not accepted.
- Gameplay and graphics must meet quality standards regardless of development method.
- Repeated low-quality or AI-generated submissions may result in account suspension.

Human-created graphics alone do not guarantee acceptance.

Before submitting Scrap Empire to any publishing platform:

- Verify current official platform requirements.
- Verify SDK integration.
- Verify advertising behavior.
- Verify save reliability.
- Verify mobile compatibility.
- Verify gameplay quality.
- Verify loading performance.
- Verify asset licenses.
- Verify asset provenance.
- Verify audio behavior.
- Verify error handling.
- Verify game stability.
- Conduct independent playtesting.
- Analyze genuine engagement and retention.

Do not repeatedly submit unpolished builds.

Do not treat publishing platforms as the primary quality assurance environment.

Promotional screenshots and thumbnails should preferably be created from actual gameplay rendering and human-created graphical assets.

Do not misrepresent the game or its development process.

## 23. Development roadmap

### Phase 0 — Project foundation

- Inspect existing repository.
- Establish permanent project requirements.
- Establish asset policy.
- Establish architectural principles.
- Create project documentation.
- Inspect available downloaded assets.

### Phase 1 — Asset Lab

- Create or inspect the asset manifest.
- Build the asset viewer.
- Establish materials.
- Establish lighting.
- Establish camera settings.
- Select initial production assets.

### Phase 2 — Core gameplay prototype

- Small scrapyard environment.
- One vehicle.
- Vehicle delivery.
- Vehicle inspection.
- Removable vehicle components.
- Component sales.
- Hydraulic press.
- Satisfying destruction animation.
- Basic economy.
- One meaningful upgrade.
- Basic save system.
- Basic analytics.

### Phase 3 — Gameplay validation

- Test with real players.
- Measure first interaction.
- Measure first reward.
- Measure session duration.
- Identify repetitive interactions.
- Improve gameplay feedback.
- Improve progression.
- Improve usability.
- Fix critical bugs.

### Phase 4 — Automation

- Employees.
- Mechanical equipment.
- Conveyor belts.
- Material sorting.
- Automated production.
- Strategic decisions.

### Phase 5 — Content and progression

Only after the core gameplay loop has demonstrated sufficient engagement:

- Additional vehicles.
- Additional equipment.
- Additional resources.
- Additional industrial areas.
- Contracts.
- Smelting.
- Manufacturing.
- Long-term progression.

### Phase 6 — Publishing preparation

- Platform integrations.
- Advertising.
- Performance optimization.
- Mobile testing.
- Save reliability testing.
- Final visual polish.
- Asset license verification.
- Release candidate preparation.

### Phase 7 — Launch and iteration

- Publish only after quality requirements are met.
- Monitor analytics.
- Monitor retention.
- Identify gameplay problems.
- Improve based on real player behavior.
- Evaluate monetization.
- Consider paid traffic only after validating engagement.

## 24. Required project documentation

Create or update the following documentation:

    CLAUDE.md

    docs/
      LESSONS_LEARNED.md
      GAME_DESIGN.md
      ART_DIRECTION.md
      TECHNICAL_ARCHITECTURE.md
      ASSET_CREDITS.md
      SAVE_SYSTEM.md
      ANALYTICS.md
      ADVERTISING.md
      QUALITY_CHECKLIST.md
      ROADMAP.md
      DECISIONS.md

Purpose:

- CLAUDE.md: permanent critical project instructions.
- LESSONS_LEARNED.md: Bumper Logic findings and mistakes to avoid.
- GAME_DESIGN.md: gameplay mechanics and progression.
- ART_DIRECTION.md: approved visual style and material direction.
- TECHNICAL_ARCHITECTURE.md: architectural principles.
- ASSET_CREDITS.md: asset authorship and licensing records.
- SAVE_SYSTEM.md: persistence requirements.
- ANALYTICS.md: event definitions and session measurement.
- ADVERTISING.md: advertising policies and architecture.
- QUALITY_CHECKLIST.md: testing and release requirements.
- ROADMAP.md: development phases.
- DECISIONS.md: significant project decisions and rationale.

Keep CLAUDE.md concise enough to avoid unnecessary context consumption.

Place detailed specifications in the relevant documentation files and reference them from CLAUDE.md.

Do not duplicate this entire specification into every documentation file.

Do not overwrite existing project decisions without inspecting and reconciling them.

## 25. Permanent development rules

1. Gameplay quality comes before content quantity.
2. Validate the core gameplay loop before scaling.
3. Use verified human-created graphical assets.
4. Preserve and document commercial-use licenses.
5. Do not generate visual assets using generative AI.
6. Do not use Blender MCP without explicit permission.
7. Avoid unnecessary AI token consumption.
8. Keep architecture modular.
9. Separate gameplay from rendering.
10. Separate platform integrations from game logic.
11. Implement reliable persistence.
12. Protect all economic transactions against duplication.
13. Implement meaningful analytics.
14. Never artificially inflate engagement metrics.
15. Do not interrupt critical gameplay with advertisements.
16. Verify platform-specific advertising requirements.
17. Test desktop and mobile environments.
18. Prioritize performance and stability.
19. Do not purchase traffic before validating retention.
20. Do not submit low-quality or unfinished builds.
21. Do not introduce unnecessary dependencies.
22. Do not perform unrelated refactoring.
23. Do not invent asset metadata or platform requirements.
24. Record important architectural decisions.
25. Preserve original third-party assets.
26. Do not implement speculative systems before their development phase.
27. Do not silently change approved project requirements.
28. Do not claim that unimplemented functionality is complete.
29. Report unresolved risks and limitations.
30. Prefer working, tested software over unnecessary complexity.

## 26. Current task

Do not start implementing the complete game.

Do not generate graphics.

Do not use Blender.

Do not implement production advertising integrations.

Do not install new dependencies unless explicitly required and approved.

First:

1. Inspect the existing repository structure.
2. Inspect the existing CLAUDE.md, if present.
3. Inspect existing project documentation.
4. Identify conflicts with these requirements.
5. Preserve existing valid implementation decisions.
6. Create or update the documentation described above.
7. Establish concise permanent project instructions in CLAUDE.md.
8. Record the historical Bumper Logic lessons separately from new project hypotheses.
9. Document unverified assumptions.
10. Identify the current development phase.
11. Recommend the next smallest practical development task.

Only documentation changes are authorized by this task.

Do not implement gameplay, change production code, restructure the repository or modify downloaded assets.

## 27. Completion report

After completing the documentation task, provide a concise report containing:

- Files inspected.
- Files created.
- Files updated.
- Existing decisions preserved.
- Conflicts discovered.
- Requirements added to CLAUDE.md.
- Unverified assumptions.
- Missing information.
- Potential project risks.
- Current development phase.
- Recommended next development task.

Provide the final report in Russian.

Do not provide unnecessary long explanations.

END OF PROJECT REQUIREMENTS.