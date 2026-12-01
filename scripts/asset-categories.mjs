// Category + tags for each model, derived from file names and the packs' own preview images
// (checked visually 2026-12-01). Nothing here describes geometry we have not seen.
// First matching rule wins. Add `tags` for secondary categories / searchable traits.

export const CATEGORIES = [
  'Vehicles', 'Vehicle Parts', 'Trucks', 'Heavy Machinery', 'Factory Equipment', 'Conveyors',
  'Buildings', 'Construction', 'Containers', 'Resources', 'Tools', 'Fences', 'Environment',
  'Decorations', 'Other',
];

/** @type {Record<string, [RegExp, string, string[]][]>} library id → rules on lower-cased name */
const RULES = {
  'car-kit': [
    [/^debris-tire|^wheel-/, 'Vehicle Parts', ['wheel', 'scrap']],
    [/^debris-/, 'Vehicle Parts', ['scrap', 'Resources']],
    [/^(truck|truck-flat|delivery|delivery-flat|firetruck)$/, 'Trucks', ['Vehicles']],
    [/^garbage-truck$/, 'Trucks', ['Vehicles', 'scrap-hauling']],
    [/^tractor-shovel$/, 'Heavy Machinery', ['Vehicles', 'loader']],
    [/^tractor/, 'Heavy Machinery', ['Vehicles']],
    [/^kart-/, 'Vehicles', ['kart', 'has-character']],
    [/^cone/, 'Construction', ['road-safety', 'Decorations']],
    [/^box$/, 'Containers', ['box']],
    [/.*/, 'Vehicles', ['car']],
  ],
  'lowpoly-cars': [[/.*/, 'Vehicles', ['car']]],
  'factory-kit': [
    [/^conveyor-/, 'Conveyors', ['Factory Equipment']],
    [/^conveyor$/, 'Conveyors', ['Factory Equipment']],
    [/^crane-magnet$/, 'Factory Equipment', ['Heavy Machinery', 'magnet', 'scrap-handling']],
    [/^crane/, 'Factory Equipment', ['Heavy Machinery', 'crane']],
    [/^(machine|robot-arm|scanner|hopper|piston|cog|lever|button|screen)/, 'Factory Equipment', []],
    [/^pipe-/, 'Factory Equipment', ['piping']],
    [/^(structure|catwalk|door)/, 'Buildings', ['modular', 'interior']],
    [/^(floor|top)/, 'Environment', ['floor-tile']],
    [/^box-/, 'Containers', ['box', 'crate']],
    [/^(arrow|indicator|warning|cone)/, 'Decorations', ['signage']],
    [/^oopi$/, 'Other', ['character']],
  ],
  'city-kit-industrial': [
    [/^building-/, 'Buildings', ['industrial']],
    [/^(chimney|water-tower)/, 'Buildings', ['industrial', 'detail']],
    [/^shipping-container/, 'Containers', ['shipping-container']],
    [/^detail-tank/, 'Containers', ['tank', 'Factory Equipment']],
    [/^(solar|windmill)/, 'Environment', ['energy', 'Decorations']],
  ],
  'building-kit': [
    [/^barricade-/, 'Buildings', ['modular', 'boarded-up']],
    [/^border/, 'Environment', ['modular', 'curb']],
    [/^(wall|floor|roof|column|stairs|door|gutter|plating|detail-pipe)/, 'Buildings', ['modular']],
  ],
  'construction-pack': [
    [/^(barrel|bin|bucket|paint bucket|box|container|skip|fuel|gas tank|pallet)/, 'Containers', []],
    [/^barrier/, 'Fences', ['road-safety', 'Construction']],
    [/^fence/, 'Fences', []],
    [/^(bolts|nails|brick|cinderblock|cement bag|plank [ab]|steel [ab]|pipe [ab]|spool)/, 'Resources', ['building-material']],
    [/^(cement mixer)$/, 'Heavy Machinery', ['Construction']],
    [/^crane$/, 'Heavy Machinery', ['crane', 'Construction']],
    [/^(goggles|headphones|helmet)$/, 'Tools', ['ppe']],
    [/^(clipboard|drill|hammer|level|mallet|rake|saw|screwdriver|shovel|sledgehammer|spanner|tape measure|toolbox|wheelbarrow)/, 'Tools', []],
    [/^cone/, 'Construction', ['road-safety', 'Decorations']],
    [/^(floor|wall|window|stairs|pillar|scaffolding|ladder|pipe holder|plank holder|steel holder|wood stand)/, 'Construction', []],
    [/^(radio|toilet|work light)/, 'Decorations', []],
  ],
};

export function categorize(library, name) {
  const n = name.trim().toLowerCase();
  for (const [re, category, extra] of RULES[library] ?? []) {
    if (re.test(n)) {
      const tags = [...new Set(extra.map((t) => t))];
      return { category, tags };
    }
  }
  return { category: 'Other', tags: [] };
}
