/**
 * Spell area-of-effect definitions for the Spell AoE palette.
 *
 * Each spell places a template Region (Foundry v14 keeps measured templates as Regions) and plays JB2A
 * animations on it with Sequencer.
 *
 * Shape sizes are in feet (the scene's distance units):
 *  - circle:    { size: radius }
 *  - cone:      { size: length }
 *  - line:      { size: length, width }
 *  - rectangle: { size: side }
 *  - ring:      { size: radius, width: band thickness }
 *  - emanation: { size: radius }   (attached to a token; the region follows it)
 *
 * mode:
 *  - "instant":   the animation plays once (intro) and any loop ends after the configured number of seconds;
 *                 the template stays until someone deletes it.
 *  - "lingering": the loop persists until the template is deleted.
 *  - "aura":      the template is attached to the token under the cursor and the loop plays on that token
 *                 until the template is deleted.
 *
 * Effects: { file, fallback, kind: "once"|"loop", scale, opacity, belowTokens, fadeIn, fadeOut, playbackRate,
 *            stretch (cone/line: stretch along the template), onlyX (keep native thickness when stretching) }
 * `file` is the Patreon JB2A path, `fallback` the free-pack path.
 */
export const AOE_SPELLS = [
  {
    id: "wall-of-fire",
    name: "Wall of Fire",
    icon: "fa-fire-flame-simple",
    level: 4, school: "Evocation",
    mode: "lingering",
    variants: [
      {
        id: "line", label: "Line (60 ft)",
        shape: { type: "line", size: 60, width: 5 },
        effects: [
          { file: "jb2a.wall_of_fire.500x100.yellow", fallback: "jb2a.wall_of_fire.500x100.yellow", kind: "loop", stretch: true, onlyX: true, scale: 1.15 }
        ]
      },
      {
        id: "ring", label: "Ring (10 ft radius)",
        shape: { type: "ring", size: 10, width: 5 },
        effects: [
          { file: "jb2a.wall_of_fire.ring.yellow", fallback: "jb2a.fire_ring.900px.red", kind: "loop", scale: 1.0 }
        ]
      }
    ]
  },
  {
    id: "fireball",
    name: "Fireball",
    icon: "fa-explosion",
    level: 3, school: "Evocation",
    mode: "instant",
    shape: { type: "circle", size: 20 },
    effects: [
      { file: "jb2a.fireball.explosion.orange", fallback: "jb2a.fireball.explosion.orange", kind: "once", scale: 1.35 },
      { file: "jb2a.fireball.loop_debris.orange", fallback: "jb2a.fireball.loop_debris.orange", kind: "loop", scale: 1.1, opacity: 0.9, delay: 700 }
    ]
  },
  {
    id: "spirit-guardians",
    name: "Spirit Guardians",
    icon: "fa-ghost",
    level: 3, school: "Conjuration",
    mode: "aura",
    shape: { type: "emanation", size: 15 },
    effects: [
      { file: "jb2a.spirit_guardians.blueyellow.ring", fallback: "jb2a.spirit_guardians.blueyellow.ring", kind: "loop", scale: 1.0, belowTokens: true }
    ]
  },
  {
    id: "hunger-of-hadar",
    name: "Hunger of Hadar",
    icon: "fa-spaghetti-monster-flying",
    level: 3, school: "Conjuration",
    mode: "lingering",
    shape: { type: "circle", size: 20 },
    effects: [
      { file: "jb2a.darkness.black", fallback: "jb2a.darkness.black", kind: "loop", scale: 1.05, opacity: 0.75 },
      { file: "jb2a.black_tentacles.dark_purple", fallback: "jb2a.black_tentacles.dark_purple", kind: "loop", scale: 0.95, opacity: 0.9, belowTokens: true }
    ]
  },
  {
    id: "thunder-step",
    name: "Thunder Step",
    icon: "fa-bolt-lightning",
    level: 3, school: "Conjuration",
    mode: "instant",
    shape: { type: "circle", size: 10 },
    effects: [
      { file: "jb2a.thunderwave.center.blue", fallback: "jb2a.thunderwave.center.blue", kind: "once", scale: 1.25 }
    ]
  },
  {
    id: "beacon-of-hope",
    name: "Beacon of Hope",
    icon: "fa-hands-praying",
    level: 3, school: "Abjuration",
    mode: "instant",
    shape: { type: "circle", size: 30 },
    effects: [
      { file: "jb2a.bless.400px.intro.yellow", fallback: "jb2a.bless.400px.intro.yellow", kind: "once", scale: 1.0, belowTokens: true },
      { file: "jb2a.bless.400px.loop.yellow", fallback: "jb2a.bless.400px.loop.yellow", kind: "loop", scale: 1.0, belowTokens: true, delay: 900 }
    ]
  },
  {
    id: "crusaders-mantle",
    name: "Crusader's Mantle",
    icon: "fa-shield-cross",
    level: 3, school: "Evocation",
    mode: "aura",
    shape: { type: "emanation", size: 30 },
    effects: [
      { file: "jb2a.bless.400px.loop.yellow", fallback: "jb2a.bless.400px.loop.yellow", kind: "loop", scale: 1.0, opacity: 0.75, belowTokens: true }
    ]
  },
  {
    id: "guardian-of-faith",
    name: "Guardian of Faith",
    icon: "fa-shield-halved",
    level: 4, school: "Conjuration",
    mode: "lingering",
    shape: { type: "circle", size: 10 },
    effects: [
      { file: "jb2a.markers.shield_rampart.loop.03.yellow", fallback: "jb2a.shield.01.loop.blue", kind: "loop", scale: 1.0, belowTokens: true, opacity: 0.9 },
      { file: "jb2a.spiritual_weapon.greatsword.01.spectral.02.orange", fallback: "jb2a.spiritual_weapon.greatsword.01.spectral.02.green", kind: "loop", scale: 0.35, opacity: 0.95 }
    ]
  },
  {
    id: "burning-hands",
    name: "Burning Hands",
    icon: "fa-fire-flame-curved",
    level: 1, school: "Evocation",
    mode: "instant",
    shape: { type: "cone", size: 15 },
    effects: [
      { file: "jb2a.burning_hands.01.orange", fallback: "jb2a.burning_hands.01.orange", kind: "once", stretch: true }
    ]
  },
  {
    id: "daylight",
    name: "Daylight",
    icon: "fa-sun",
    level: 3, school: "Evocation",
    mode: "lingering",
    shape: { type: "circle", size: 60 },
    light: { bright: 60, dim: 120, color: "#fff1c9", alpha: 0.2 },
    effects: [
      { file: "jb2a.markers.light.loop.yellow", fallback: "jb2a.bless.400px.loop.yellow", kind: "loop", scale: 0.6, opacity: 0.45, belowTokens: true }
    ]
  },
  {
    id: "slow",
    name: "Slow",
    icon: "fa-hourglass-half",
    level: 3, school: "Transmutation",
    mode: "lingering",
    shape: { type: "rectangle", size: 40 },
    effects: [
      { file: "jb2a.magic_signs.circle.02.transmutation.intro.dark_yellow", fallback: "jb2a.magic_signs.circle.02.transmutation.intro.dark_yellow", kind: "once", scale: 1.0, belowTokens: true },
      { file: "jb2a.magic_signs.circle.02.transmutation.loop.dark_yellow", fallback: "jb2a.magic_signs.circle.02.transmutation.loop.dark_yellow", kind: "loop", scale: 1.0, opacity: 0.8, belowTokens: true, delay: 1200 }
    ]
  }
];

/** Look up a spell by id. */
export function getSpell(id) {
  return AOE_SPELLS.find(s => s.id === id) ?? null;
}

/** Resolve the shape + effects for a spell, honouring variants. */
export function resolveVariant(spell, variantId) {
  if ( !spell.variants?.length ) return { id: null, label: null, shape: spell.shape, effects: spell.effects };
  return spell.variants.find(v => v.id === variantId) ?? spell.variants[0];
}
