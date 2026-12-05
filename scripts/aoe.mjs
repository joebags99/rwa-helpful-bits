import { MODULE_ID, log, warn, isResponsibleClient } from "./constants.mjs";
import * as settings from "./settings.mjs";
import { hasSequencer } from "./animations.mjs";
import { AOE_SPELLS, getSpell, resolveVariant } from "./aoe-spells.mjs";

/**
 * Spell AoE placement: creates a template Region for a spell and plays JB2A animations on it.
 *
 * Foundry v14 folded measured templates into Regions (a Region flagged `core.MeasuredTemplate`), and
 * `canvas.regions.placeRegions` is the interactive placement workflow the system itself uses.
 */

const FLAG = "aoe";
const effectName = regionId => `${MODULE_ID}.aoe.${regionId}`;

/* -------------------------------------------- */
/*  Availability                                */
/* -------------------------------------------- */

export function aoeSupported() {
  return typeof canvas?.regions?.placeRegions === "function";
}

export function jb2aActive() {
  return !!(game.modules.get("jb2a_patreon")?.active || game.modules.get("JB2A_DnD5e")?.active);
}

/* -------------------------------------------- */
/*  Shape data                                  */
/* -------------------------------------------- */

/**
 * Convert feet to canvas pixels for the current scene.
 * @param {number} feet
 * @returns {number}
 */
function px(feet) {
  return feet * (canvas.scene.grid.size / canvas.scene.grid.distance);
}

/**
 * Build Region shape data for a spell shape (sizes in scene distance units).
 * @param {object} shape  { type, size, width }
 * @returns {object}
 */
function shapeData(shape) {
  const size = px(shape.size);
  const width = px(shape.width ?? canvas.scene.grid.distance);
  const base = { x: 0, y: 0, rotation: 0 };
  switch ( shape.type ) {
    case "circle": return { ...base, type: "circle", radius: size };
    case "cone": return { ...base, type: "cone", radius: size, angle: CONFIG.MeasuredTemplate?.defaults?.angle ?? 53.13 };
    case "line": return { ...base, type: "line", length: size, width };
    case "rectangle": return { ...base, type: "rectangle", width: size, height: size };
    case "ring": return { ...base, type: "ring", radius: size, outerWidth: width / 2, innerWidth: width / 2 };
    case "emanation": return {
      type: "emanation", radius: size,
      base: {
        ...base, type: "token", width: 1, height: 1,
        shape: canvas.grid.isHexagonal ? CONST.TOKEN_SHAPES.ELLIPSE_1 : CONST.TOKEN_SHAPES.RECTANGLE_1
      }
    };
  }
  throw new Error(`Unknown AoE shape type "${shape.type}"`);
}

/**
 * The footprint of a placed region shape in grid squares (used to size animations).
 * @param {object} shape  Region shape data (pixels).
 * @returns {{width: number, height: number}}
 */
function shapeExtentGrid(shape) {
  const g = canvas.scene.grid.size;
  switch ( shape.type ) {
    case "circle":
    case "cone": return { width: (shape.radius * 2) / g, height: (shape.radius * 2) / g };
    case "ring": {
      const outer = (shape.radius + (shape.outerWidth ?? 0)) * 2;
      return { width: outer / g, height: outer / g };
    }
    case "line": return { width: shape.length / g, height: shape.width / g };
    case "rectangle": return { width: shape.width / g, height: shape.height / g };
    default: return { width: 1, height: 1 };
  }
}

/* -------------------------------------------- */
/*  Placement                                   */
/* -------------------------------------------- */

/**
 * Let the user place a spell's template and then animate it.
 * @param {string} spellId
 * @param {object} [options]
 * @param {string} [options.variant]   Variant id for spells that have several shapes.
 * @returns {Promise<RegionDocument|null>}  The created template region, or null if cancelled.
 */
export async function placeSpell(spellId, { variant } = {}) {
  const spell = getSpell(spellId);
  if ( !spell ) {
    ui.notifications.warn(game.i18n.format("RWAHB.AoE.UnknownSpell", { id: spellId }));
    return null;
  }
  if ( !aoeSupported() ) {
    ui.notifications.warn(game.i18n.localize("RWAHB.AoE.Unsupported"));
    return null;
  }
  const v = resolveVariant(spell, variant);
  const aura = v.shape.type === "emanation";
  if ( aura ) ui.notifications.info(game.i18n.format("RWAHB.AoE.HoverToken", { spell: spell.name }));

  // Interactive placement (left-click confirms, right-click/escape cancels). We create the document
  // ourselves so the template carries our flags from the start.
  let placed = null;
  const results = await canvas.regions.placeRegions([{
    name: `${spell.name} [${game.user.name}]`,
    color: game.user.color,
    displayMeasurements: true,
    highlightMode: "coverage",
    shapes: [shapeData(v.shape)],
    "flags.core.MeasuredTemplate": true
  }], {
    attachToToken: aura,
    create: false,
    allowRotation: v.shape.type !== "rectangle",
    preConfirm: ({ document }) => {
      if ( aura && !document.attachment?.token ) {
        ui.notifications.warn(game.i18n.localize("RWAHB.AoE.NeedToken"));
        return false;
      }
      placed = document.toObject();
    }
  });
  if ( !results?.length || !placed ) return null;

  const shape = placed.shapes.at(-1);
  const tokenId = placed.attachment?.token;
  if ( aura && tokenId ) {
    const token = canvas.scene.tokens.get(tokenId);
    if ( token ) Object.assign(shape.base, { x: token.x, y: token.y, width: token.width, height: token.height, shape: token.shape });
  }

  const data = {
    name: placed.name,
    color: placed.color,
    shapes: [shape],
    levels: canvas.level ? [canvas.level.id] : undefined,
    attachment: { token: aura ? tokenId : undefined },
    visibility: CONST.REGION_VISIBILITY.ALWAYS,
    highlightMode: "coverage",
    displayMeasurements: true,
    flags: {
      core: { MeasuredTemplate: true },
      [MODULE_ID]: {
        [FLAG]: { spell: spell.id, variant: v.id, mode: spell.mode, user: game.user.id }
      }
    }
  };
  if ( data.levels === undefined ) delete data.levels;

  let region;
  try {
    [region] = await canvas.scene.createEmbeddedDocuments("Region", [data]);
  } catch(err) {
    warn("Failed to create spell template", err);
    ui.notifications.error(game.i18n.localize("RWAHB.AoE.CreateFailed"));
    return null;
  }
  if ( !region ) return null;

  await animateRegion(region, spell, v);
  if ( spell.light && game.user.isGM && settings.get(settings.SETTINGS.aoeDaylightLight) ) {
    await createLinkedLight(region, spell.light);
  }
  return region;
}

/* -------------------------------------------- */
/*  Animation                                   */
/* -------------------------------------------- */

/**
 * Resolve the playable file for an effect spec (Patreon path first, then the free-pack fallback).
 * @param {object} fx
 * @returns {string|null}
 */
function resolveFile(fx) {
  for ( const path of [fx.file, fx.fallback] ) {
    if ( !path ) continue;
    try {
      if ( Sequencer.Database.entryExists(path) ) return path;
    } catch(err) { /* ignore */ }
  }
  return null;
}

/**
 * Play the spell's effects on a freshly placed region.
 * @param {RegionDocument} region
 * @param {object} spell
 * @param {object} variant   Resolved variant ({ shape, effects }).
 */
export async function animateRegion(region, spell, variant) {
  if ( !settings.get(settings.SETTINGS.animationsEnabled) ) return;
  if ( !hasSequencer() ) return;
  const shape = region.shapes?.[0];
  if ( !shape ) return;

  const name = effectName(region.id);
  const instant = spell.mode === "instant";
  const holdMs = Math.max(1, settings.get(settings.SETTINGS.aoeInstantDuration) ?? 15) * 1000;
  const emanation = shape.type === "emanation";
  const tokenId = region.attachment?.token ?? region.attachment?.tokenId ?? null;
  const tokenDoc = emanation && tokenId ? canvas.scene.tokens.get(tokenId) : null;
  const token = tokenDoc?.object ?? null;
  // Auras attach to the token; anything else (including an aura whose token cannot be found) to the template.
  const aura = emanation && !!token;
  const target = aura ? token : (region.object ?? region);
  if ( !target ) {
    warn(`No target to animate ${spell.name} on`, { regionId: region.id, tokenId });
    return;
  }

  // Size, in grid squares, of the area the loop should cover.
  let extent;
  const g = canvas.scene.grid.size;
  if ( emanation ) {
    const radiusGrid = (shape.radius ?? 0) / g;
    const baseGrid = aura
      ? Math.max(tokenDoc.width ?? 1, tokenDoc.height ?? 1)
      : Math.max((shape.base?.width ?? 1), (shape.base?.height ?? 1));
    extent = { width: radiusGrid * 2 + baseGrid, height: radiusGrid * 2 + baseGrid };
  } else extent = shapeExtentGrid(shape);
  const directional = (shape.type === "cone") || (shape.type === "line");
  log(`AoE: animating ${spell.name}`, { mode: spell.mode, shape: shape.type, aura, tokenId, extent,
    files: (variant.effects ?? []).map(f => resolveFile(f)) });

  const seq = new Sequence(MODULE_ID);
  let played = 0;
  try {
  for ( const fx of variant.effects ?? [] ) {
    const file = resolveFile(fx);
    if ( !file ) {
      warn(`No JB2A file found for ${spell.name}: ${fx.file} / ${fx.fallback}`);
      continue;
    }
    const loop = fx.kind === "loop";
    const e = seq.effect().file(file).name(name);
    if ( fx.delay ) e.delay(fx.delay);

    // Position & size.
    if ( directional && fx.stretch ) {
      e.attachTo(target, { bindVisibility: false, bindAlpha: false })
        .stretchTo(target, { attachTo: true, onlyX: !!fx.onlyX });
      if ( fx.scale ) e.scale(fx.scale);
    } else {
      e.attachTo(target, { bindVisibility: false, bindAlpha: false, bindRotation: false });
      const scale = fx.scale ?? 1;
      const square = Math.max(extent.width, extent.height);
      if ( shape.type === "line" || shape.type === "rectangle" ) {
        e.size({ width: extent.width * scale, height: extent.height * scale }, { gridUnits: true });
        if ( shape.rotation ) e.rotate(shape.rotation);
      } else e.size(square * scale, { gridUnits: true });
    }

    // Lifetime.
    if ( loop ) {
      if ( instant ) e.duration(holdMs).fadeOut(1500);
      else e.persist().fadeOut(800);
      e.fadeIn(fx.fadeIn ?? 500);
    } else if ( fx.fadeOut ) e.fadeOut(fx.fadeOut);

    if ( fx.opacity !== undefined ) e.opacity(fx.opacity);
    if ( fx.belowTokens ) e.belowTokens();
    if ( fx.playbackRate ) e.playbackRate(fx.playbackRate);
    if ( fx.tint ) e.tint(fx.tint);
    played++;
  }
  } catch(err) {
    warn(`Could not build the ${spell.name} animation`, err);
    return;
  }
  if ( !played ) return;
  try {
    await seq.play();
  } catch(err) {
    warn(`Sequencer failed to play ${spell.name}`, err);
  }
}

/**
 * End every animation this module attached to a region (by name, so aura effects on tokens are covered too).
 * @param {RegionDocument} region
 */
export async function endRegionAnimation(region) {
  if ( !hasSequencer() ) return;
  try {
    await Sequencer.EffectManager.endEffects({ name: effectName(region.id), sceneId: region.parent?.id ?? undefined });
  } catch(err) {
    warn("Failed to end spell animation", err);
  }
}

/* -------------------------------------------- */
/*  Linked lights (Daylight)                    */
/* -------------------------------------------- */

function regionCenter(region) {
  const shape = region.shapes?.[0];
  if ( !shape ) return null;
  switch ( shape.type ) {
    case "rectangle": return { x: shape.x + shape.width / 2, y: shape.y + shape.height / 2 };
    case "cone":
    case "line": return { x: shape.x, y: shape.y };
    case "emanation": {
      const b = shape.base ?? {};
      const g = canvas.scene.grid.size;
      return { x: (b.x ?? 0) + ((b.width ?? 1) * g) / 2, y: (b.y ?? 0) + ((b.height ?? 1) * g) / 2 };
    }
    default: return { x: shape.x, y: shape.y };
  }
}

async function createLinkedLight(region, light) {
  const center = regionCenter(region);
  if ( !center ) return;
  try {
    await canvas.scene.createEmbeddedDocuments("AmbientLight", [{
      x: center.x, y: center.y,
      config: {
        bright: light.bright, dim: light.dim,
        color: light.color ?? "#ffffff", alpha: light.alpha ?? 0.2,
        luminosity: 0.5
      },
      flags: { [MODULE_ID]: { aoeRegion: region.id } }
    }]);
  } catch(err) {
    warn("Failed to create Daylight light", err);
  }
}

function linkedLights(region) {
  return region.parent?.lights?.filter(l => l.getFlag(MODULE_ID, "aoeRegion") === region.id) ?? [];
}

/* -------------------------------------------- */
/*  Hooks                                       */
/* -------------------------------------------- */

export function registerAoeHooks() {
  // Template removed: end its animation and remove any light it created.
  Hooks.on("deleteRegion", async (region, options, userId) => {
    if ( !region.getFlag(MODULE_ID, FLAG) ) return;
    if ( !isResponsibleClient(userId) ) return;
    await endRegionAnimation(region);
    if ( game.user.isGM ) {
      const ids = linkedLights(region).map(l => l.id);
      if ( ids.length ) await region.parent.deleteEmbeddedDocuments("AmbientLight", ids);
    }
  });

  // Template moved: keep a linked light with it (Sequencer moves attached effects itself).
  Hooks.on("updateRegion", async (region, changes, options, userId) => {
    if ( !region.getFlag(MODULE_ID, FLAG) || !("shapes" in changes) ) return;
    if ( !game.user.isGM || !isResponsibleClient(userId) ) return;
    const center = regionCenter(region);
    const lights = linkedLights(region);
    if ( !center || !lights.length ) return;
    await region.parent.updateEmbeddedDocuments("AmbientLight", lights.map(l => ({ _id: l.id, x: center.x, y: center.y })));
  });

  // Toolbar button on the Regions (templates) and Token layers.
  Hooks.on("getSceneControlButtons", controls => {
    if ( !settings.get(settings.SETTINGS.aoeEnabled) || !settings.get(settings.SETTINGS.aoeToolbar) ) return;
    const tool = {
      name: "rwa-hb-aoe",
      title: "RWAHB.AoE.Tool",
      icon: "fa-solid fa-wand-sparkles",
      order: 1000,
      button: true,
      onChange: () => openPalette()
    };
    for ( const key of ["regions", "tokens"] ) {
      const group = controls[key];
      if ( !group?.tools ) continue;
      if ( Array.isArray(group.tools) ) group.tools.push({ ...tool, onClick: tool.onChange });
      else group.tools[tool.name] = { ...tool };
    }
  });
}

/* -------------------------------------------- */
/*  Palette & API                               */
/* -------------------------------------------- */

let paletteApp = null;

export async function openPalette() {
  const { AoePalette } = await import("./aoe-palette.mjs");
  paletteApp ??= new AoePalette();
  return paletteApp.render({ force: true });
}

/**
 * Delete the spell templates on the current scene that belong to this user (all of them for a GM).
 * @param {object} [options]
 * @param {boolean} [options.all=false]  GM only: remove everyone's spell templates.
 * @returns {Promise<number>}  Number of templates removed.
 */
export async function clearTemplates({ all = false } = {}) {
  const mine = canvas.scene?.regions.filter(r => {
    const flag = r.getFlag(MODULE_ID, FLAG);
    if ( !flag ) return false;
    return (all && game.user.isGM) || flag.user === game.user.id || r.isOwner;
  }) ?? [];
  if ( !mine.length ) return 0;
  await canvas.scene.deleteEmbeddedDocuments("Region", mine.map(r => r.id));
  return mine.length;
}

/**
 * Replay the animations for every spell template on the current scene (e.g. after a reload if an
 * effect was lost). Lingering and aura spells only; instant ones have already played.
 */
export async function refreshSceneAnimations() {
  for ( const region of canvas.scene?.regions ?? [] ) {
    const flag = region.getFlag(MODULE_ID, FLAG);
    if ( !flag || flag.mode === "instant" ) continue;
    const spell = getSpell(flag.spell);
    if ( !spell ) continue;
    await endRegionAnimation(region);
    await animateRegion(region, spell, resolveVariant(spell, flag.variant));
  }
}

export const aoeApi = {
  spells: AOE_SPELLS,
  open: openPalette,
  place: placeSpell,
  clear: clearTemplates,
  refresh: refreshSceneAnimations
};

log("AoE palette module loaded");
