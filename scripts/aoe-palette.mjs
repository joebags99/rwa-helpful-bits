import { MODULE_ID } from "./constants.mjs";
import { AOE_SPELLS } from "./aoe-spells.mjs";
import { placeSpell, clearTemplates, jb2aActive } from "./aoe.mjs";
import { hasSequencer } from "./animations.mjs";

const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api;

/**
 * The Spell AoE palette: a floating list of spells; clicking one starts template placement.
 */
export class AoePalette extends HandlebarsApplicationMixin(ApplicationV2) {
  static DEFAULT_OPTIONS = {
    id: "rwa-hb-aoe-palette",
    classes: ["rwa-hb-aoe-palette"],
    window: { title: "RWAHB.AoE.Title", icon: "fa-solid fa-wand-sparkles", resizable: true },
    position: { width: 340, height: "auto" },
    actions: {
      place: AoePalette.#onPlace,
      clear: AoePalette.#onClear
    }
  };

  static PARTS = {
    body: { template: `modules/${MODULE_ID}/templates/aoe-palette.hbs` }
  };

  /** @override */
  async _prepareContext() {
    const modeLabel = mode => game.i18n.localize(`RWAHB.AoE.Mode.${mode}`);
    const shapeLabel = shape => {
      const units = canvas?.scene?.grid?.units || "ft";
      switch ( shape.type ) {
        case "circle": return game.i18n.format("RWAHB.AoE.Shape.circle", { size: shape.size, units });
        case "emanation": return game.i18n.format("RWAHB.AoE.Shape.emanation", { size: shape.size, units });
        case "cone": return game.i18n.format("RWAHB.AoE.Shape.cone", { size: shape.size, units });
        case "line": return game.i18n.format("RWAHB.AoE.Shape.line", { size: shape.size, width: shape.width, units });
        case "rectangle": return game.i18n.format("RWAHB.AoE.Shape.rectangle", { size: shape.size, units });
        case "ring": return game.i18n.format("RWAHB.AoE.Shape.ring", { size: shape.size, units });
        default: return shape.type;
      }
    };
    const spells = AOE_SPELLS.map(s => ({
      id: s.id, name: s.name, icon: s.icon, level: s.level, school: s.school,
      mode: s.mode, modeLabel: modeLabel(s.mode),
      shapeLabel: s.shape ? shapeLabel(s.shape) : null,
      variants: s.variants?.map(v => ({ id: v.id, label: v.label, shapeLabel: shapeLabel(v.shape) })) ?? null
    }));
    return {
      spells,
      sequencer: hasSequencer(),
      jb2a: jb2aActive(),
      isGM: game.user.isGM
    };
  }

  static async #onPlace(event, target) {
    const spellId = target.dataset.spell;
    const variant = target.dataset.variant || undefined;
    // Drop the window out of the way while placing, then bring it back.
    this.minimize();
    try {
      await placeSpell(spellId, { variant });
    } finally {
      this.maximize();
    }
  }

  static async #onClear(event, target) {
    const all = target.dataset.scope === "all";
    const n = await clearTemplates({ all });
    ui.notifications.info(game.i18n.format("RWAHB.AoE.Cleared", { count: n }));
  }
}
