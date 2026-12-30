/* ============================================================================
 * Última alteração: 30/12/2026 - Saint - agy (coldnote062)
 * ========================================================================== */

const MODULE_ID = "neoav-2027-q1-testes-no-chat";

const ATTRIBUTES = {
  corpo: "Corpo",
  agilidade: "Agilidade",
  tecnica: "Técnica",
  inteligencia: "Inteligência",
  sentidos: "Sentidos",
  moral: "Moral"
};

const D20_ATTRIBUTES = {
  none: "Nenhum Atributo",
  ...ATTRIBUTES
};

const TRAINING_TIERS = {
  untrained: { label: "Destreinado", multiplier: 0 },
  trained: { label: "Treinado", multiplier: 1 },
  expert: { label: "Especialista", multiplier: 2 }
};

const ROLL_MODES = {
  normal: { label: "Normal (1d20)", dice: "1d20" },
  advantage: { label: "Vantagem (2d20kh)", dice: "2d20kh" },
  disadvantage: { label: "Desvantagem (2d20kl)", dice: "2d20kl" }
};

const BASE_SKILLS = {
  arc: "Arcanismo",
  art: "Artes",
  atn: "Atenção",
  cie: "Ciências",
  con: "Conversa",
  elt: "Elite",
  fis: "Físico",
  his: "História",
  itm: "Intimidação",
  mal: "Malandragem",
  med: "Medicina",
  nat: "Natureza",
  prof1: "Profissão 1",
  prof2: "Profissão 2",
  rua: "Rua",
  sig: "Sigilo",
  tat: "Tática",
  tec: "Tecnologia",
  teo: "Teologia",
  vei: "Veículos"
};

const RESISTANCES = {
  esquiva: { label: "Esquiva", keys: ["res_esquiva", "esquiva", "esq"] },
  foco: { label: "Foco", keys: ["res_foco", "foco", "foc"] },
  vigor: { label: "Vigor", keys: ["res_vigor", "vigor", "vig"] }
};

const MAX_DAMAGE_ROWS = 5;

const PHYSICAL_DAMAGE_TYPES = ["Corte", "Perfuração", "Impacto"];

const OTHER_DAMAGE_TYPES = [
  "Corrosivo",
  "Criogênico",
  "Éter",
  "Fotônico",
  "Neural",
  "Térmico",
  "Umbral",
  "Voltaico"
].sort((a, b) => a.localeCompare(b, "pt-BR"));

const NO_ACTOR_MSG =
  "Selecione um token no mapa ou vincule um personagem ao seu usuário.";

/* ============================================================================
 * Utilitários
 * ========================================================================== */

function getActiveActor() {
  return canvas?.tokens?.controlled?.[0]?.actor ?? game.user?.character ?? null;
}

function getProps(actor) {
  return actor?.system?.props ?? actor?.system ?? {};
}

function readNumberProp(actor, key) {
  const raw = getProps(actor)[key];
  const parsed = Number(raw);
  return Number.isFinite(parsed) ? parsed : 0;
}

function readFirstNumberProp(actor, keys) {
  const props = getProps(actor);
  for (const key of keys) {
    if (props[key] !== undefined && props[key] !== null && props[key] !== "") {
      const parsed = Number(props[key]);
      if (Number.isFinite(parsed)) return parsed;
    }
  }
  const lowerMap = new Map(Object.entries(props).map(([k, v]) => [k.toLowerCase(), v]));
  for (const key of keys) {
    const val = lowerMap.get(key.toLowerCase());
    if (val !== undefined && val !== null && val !== "") {
      const parsed = Number(val);
      if (Number.isFinite(parsed)) return parsed;
    }
  }
  return 0;
}

function readTextProp(actor, key) {
  const raw = getProps(actor)[key];
  if (typeof raw === "string") return raw.trim();
  return raw != null ? String(raw).trim() : "";
}

function getHalfLevel(actor) {
  return Math.floor(readNumberProp(actor, "nvtotal") / 2);
}

function formatSigned(value) {
  return value >= 0 ? `+${value}` : `${value}`;
}

function formatPositiveSigned(value) {
  return value > 0 ? `+${value}` : `${value}`;
}

function escapeHtml(text) {
  const utils = foundry?.utils;
  if (typeof utils?.escapeHTML === "function") return utils.escapeHTML(text);
  return String(text)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function buildOptionsHtml(entries, selectedKey) {
  return Object.entries(entries)
    .map(([key, label]) => {
      const selected = key === selectedKey ? " selected" : "";
      return `<option value="${escapeHtml(key)}"${selected}>${escapeHtml(label)}</option>`;
    })
    .join("");
}

function buildFormula(dice, modifiers) {
  const parts = [dice];
  for (const { value, tag } of modifiers) {
    if (!value) continue;
    parts.push(`${formatSigned(value)}[${tag}]`);
  }
  return parts.join(" ");
}

function getSkillLabels(actor) {
  const labels = { ...BASE_SKILLS };
  const prof1 = readTextProp(actor, "nome_prof1");
  const prof2 = readTextProp(actor, "nome_prof2");
  if (prof1) labels.prof1 = `Profissão: ${prof1}`;
  if (prof2) labels.prof2 = `Profissão: ${prof2}`;
  return labels;
}

function formatDamageEntryFormula(formula, mod) {
  if (mod > 0) return `${formula} + ${mod}`;
  if (mod < 0) return `${formula} - ${Math.abs(mod)}`;
  return formula;
}

const SAVED_ROLLS_STORAGE_KEY = `${MODULE_ID}.savedRolls`;

function loadSavedRolls() {
  try {
    const raw = globalThis?.localStorage?.getItem(SAVED_ROLLS_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveRollsList(list) {
  globalThis?.localStorage?.setItem(SAVED_ROLLS_STORAGE_KEY, JSON.stringify(list));
}

function addSavedRoll(entry) {
  const list = loadSavedRolls();
  list.push({ id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, ...entry });
  saveRollsList(list);
}

function removeSavedRoll(id) {
  const list = loadSavedRolls().filter((entry) => entry.id !== id);
  saveRollsList(list);
}

function updateSavedRollIcon(id, icon) {
  const list = loadSavedRolls().map((entry) =>
    entry.id === id ? { ...entry, icon } : entry
  );
  saveRollsList(list);
}

function buildSavedD20Preview({ attrKey, trainingKey, useHalfLevel, manualBonus }) {
  const tags = [];
  if (attrKey && attrKey !== "none") {
    tags.push(`[${D20_ATTRIBUTES[attrKey] ?? attrKey}]`);
  }
  if (trainingKey && trainingKey !== "untrained") {
    tags.push(`[${TRAINING_TIERS[trainingKey]?.label ?? trainingKey}]`);
  }
  if (useHalfLevel) {
    tags.push("[1/2 Nível]");
  }
  if (manualBonus) {
    tags.push(`[Bônus Manual ${formatPositiveSigned(manualBonus)}]`);
  }
  return tags.join(" ");
}

function buildSavedDamagePreview(entries) {
  return entries
    .map((entry) => {
      if (entry.attributeKey) {
        const attrLabel = ATTRIBUTES[entry.attributeKey] ?? entry.attributeKey;
        return `${entry.formula} [${attrLabel}, ${entry.damageType}]`;
      }
      return `${entry.formula} [${entry.damageType}]`;
    })
    .join(", ");
}

function isSavedDamageItem(item) {
  return item.type === "damage" || (!item.type && item.icon === "icons/svg/sword.svg");
}

function renderSavedRollItemHtml(item) {
  const isDamage = isSavedDamageItem(item);
  const rightToggleHtml = isDamage
    ? `
        <div class="${MODULE_ID}-saved-mult-toggle" data-saved-id="${escapeHtml(item.id)}" role="group" aria-label="Multiplicador de Dados">
          <button type="button" class="${MODULE_ID}-saved-mult-btn" data-action="toggle-saved-mult" data-mult="2" data-saved-id="${escapeHtml(item.id)}" aria-pressed="false" title="Crítico x2">x2</button>
          <button type="button" class="${MODULE_ID}-saved-mult-btn" data-action="toggle-saved-mult" data-mult="3" data-saved-id="${escapeHtml(item.id)}" aria-pressed="false" title="Crítico x3">x3</button>
          <button type="button" class="${MODULE_ID}-saved-mult-btn" data-action="toggle-saved-mult" data-mult="4" data-saved-id="${escapeHtml(item.id)}" aria-pressed="false" title="Crítico x4">x4</button>
        </div>
      `
    : `
        <div class="${MODULE_ID}-saved-vd-toggle" data-saved-id="${escapeHtml(item.id)}" role="group" aria-label="Vantagem ou Desvantagem">
          <button type="button" class="${MODULE_ID}-saved-vd-btn" data-action="toggle-saved-vd" data-vd="advantage" data-saved-id="${escapeHtml(item.id)}" aria-pressed="false" title="Vantagem (2d20kh)">V</button>
          <span class="${MODULE_ID}-saved-vd-sep" aria-hidden="true"></span>
          <button type="button" class="${MODULE_ID}-saved-vd-btn" data-action="toggle-saved-vd" data-vd="disadvantage" data-saved-id="${escapeHtml(item.id)}" aria-pressed="false" title="Desvantagem (2d20kl)">D</button>
        </div>
      `;

  return `
    <div class="${MODULE_ID}-saved-item" data-saved-id="${escapeHtml(item.id)}">
      <button type="button" class="${MODULE_ID}-saved-icon-btn" data-action="pick-saved-icon" data-saved-id="${escapeHtml(item.id)}" title="Alterar ícone">
        <img class="${MODULE_ID}-saved-icon" src="${escapeHtml(item.icon || "icons/svg/dice-target.svg")}" alt="" />
      </button>
      <button type="button" class="${MODULE_ID}-saved-export-macro" data-action="export-saved-macro" data-saved-id="${escapeHtml(item.id)}" title="Exportar como Macro">
        <i class="fa-solid fa-file-export"></i>
      </button>
      <div class="${MODULE_ID}-saved-info">
        <span class="${MODULE_ID}-saved-label">${escapeHtml(item.label)}</span>
        <span class="${MODULE_ID}-saved-formula">${escapeHtml(item.formula || "")}</span>
      </div>
      <div class="${MODULE_ID}-saved-actions">
        <button type="button" class="${MODULE_ID}-saved-delete" data-action="delete-saved-roll" data-saved-id="${escapeHtml(item.id)}" title="Deletar rolamento salvo">
          <i class="fa-solid fa-trash"></i>
        </button>
        <button type="button" class="${MODULE_ID}-saved-run" data-action="run-saved-roll" data-saved-id="${escapeHtml(item.id)}">
          <i class="fa-solid fa-dice-d20"></i> Rolar
        </button>
        ${rightToggleHtml}
      </div>
    </div>
  `;
}

function renderSavedRollsHtml() {
  const list = loadSavedRolls();
  const d20List = list.filter((item) => !isSavedDamageItem(item));
  const damageList = list.filter((item) => isSavedDamageItem(item));

  const d20Content =
    d20List.length > 0
      ? `<div class="${MODULE_ID}-saved-list">${d20List.map(renderSavedRollItemHtml).join("")}</div>`
      : `<p class="${MODULE_ID}-saved-empty">Nenhum teste d20 salvo.</p>`;

  const damageContent =
    damageList.length > 0
      ? `<div class="${MODULE_ID}-saved-list">${damageList.map(renderSavedRollItemHtml).join("")}</div>`
      : `<p class="${MODULE_ID}-saved-empty">Nenhum dano salvo.</p>`;

  return `
    <div class="${MODULE_ID}-saved-split">
      <div class="${MODULE_ID}-saved-section">
        <div class="${MODULE_ID}-saved-section-title">Testes d20</div>
        ${d20Content}
      </div>
      <hr class="${MODULE_ID}-saved-divider" />
      <div class="${MODULE_ID}-saved-section">
        <div class="${MODULE_ID}-saved-section-title">Dano</div>
        ${damageContent}
      </div>
    </div>
  `;
}

async function createAndAssignHotbarMacro(name, command, img = "icons/svg/dice-target.svg") {
  const macro = await Macro.create({
    name,
    type: "script",
    img,
    command
  });

  if (!macro) {
    ui.notifications.error("Não foi possível criar o macro.");
    return;
  }

  const hotbar = game.user?.hotbar ?? {};
  let emptySlot = null;
  for (let slot = 1; slot <= 50; slot++) {
    if (!hotbar[slot]) {
      emptySlot = slot;
      break;
    }
  }

  if (emptySlot) {
    await game.user.assignHotbarMacro(macro, emptySlot);
    ui.notifications.info(
      `Macro "${macro.name}" criado e adicionado ao slot ${emptySlot} da hotbar.`
    );
  } else {
    ui.notifications.info(
      `Macro "${macro.name}" criado no diretório de macros (hotbar cheia).`
    );
  }
}

function buildD20MacroCommand({
  attrKey,
  attrLabel,
  trainingLabel,
  trainingMultiplier,
  useHalfLevel,
  manualBonus,
  customLabel
}) {
  return `const actor = canvas?.tokens?.controlled?.[0]?.actor ?? game.user?.character ?? null;
if (!actor) {
  ui.notifications.warn(${JSON.stringify(NO_ACTOR_MSG)});
  return;
}

const props = actor?.system?.props ?? actor?.system ?? {};
const readNum = (key) => {
  const n = Number(props[key]);
  return Number.isFinite(n) ? n : 0;
};

const activeMode = typeof rollMode === "string" ? rollMode : "normal";
const modeMap = {
  normal: { label: "Normal (1d20)", dice: "1d20" },
  advantage: { label: "Vantagem (2d20kh)", dice: "2d20kh" },
  disadvantage: { label: "Desvantagem (2d20kl)", dice: "2d20kl" }
};
const selectedMode = modeMap[activeMode] ?? modeMap.normal;

const attrKey = ${JSON.stringify(attrKey)};
const attrVal = attrKey === "none" ? 0 : readNum(attrKey);
const bt = readNum("bt");
const trainingVal = bt * ${JSON.stringify(trainingMultiplier)};
const halfLevelVal = ${JSON.stringify(useHalfLevel)} ? Math.floor(readNum("nvtotal") / 2) : 0;
const manualBonus = ${JSON.stringify(manualBonus)};

const parts = [selectedMode.dice];
const mods = [
  { value: attrVal, tag: ${JSON.stringify(attrLabel)} },
  { value: trainingVal, tag: ${JSON.stringify(trainingLabel)} },
  { value: halfLevelVal, tag: "Metade do Nível" },
  { value: manualBonus, tag: "Bônus" }
];

for (const { value, tag } of mods) {
  if (!value) continue;
  parts.push(\`\${value >= 0 ? \`+\${value}\` : value}[\${tag}]\`);
}

const roll = new Roll(parts.join(" "));
await roll.evaluate();
await roll.toMessage({
  speaker: ChatMessage.getSpeaker({ actor }),
  flavor: \`<strong>${escapeHtml(customLabel)}</strong> <small>(\${selectedMode.label})</small>\`
});`;
}

function buildDamageMacroCommand({ entries, customLabel }) {
  return `const actor = canvas?.tokens?.controlled?.[0]?.actor ?? game.user?.character ?? null;
const props = actor?.system?.props ?? actor?.system ?? {};
const readNum = (key) => {
  const n = Number(props[key]);
  return Number.isFinite(n) ? n : 0;
};

const mult = typeof damageMultiplier === "number" && damageMultiplier > 1 ? damageMultiplier : 1;
const multiplyDice = (formula, factor) => {
  if (factor <= 1) return formula;
  return String(formula).replace(/(^|[^a-zA-Z0-9_.])(\\d*)d(\\d+|f)/gi, (_m, prefix, countStr, faces) => {
    const count = countStr ? Number(countStr) : 1;
    return \`\${prefix}\${count * factor}d\${faces}\`;
  });
};

const entries = ${JSON.stringify(entries)};
const resolved = entries.map((entry) => {
  const mod = entry.attributeKey && actor ? readNum(entry.attributeKey) : 0;
  const baseFormula = multiplyDice(entry.formula, mult);
  let fullFormula = baseFormula;
  if (mod > 0) fullFormula = \`\${baseFormula} + \${mod}\`;
  else if (mod < 0) fullFormula = \`\${baseFormula} - \${Math.abs(mod)}\`;
  return { ...entry, fullFormula };
});

const combinedFormula = resolved
  .map((entry) => \`(\${entry.fullFormula})[\${entry.damageType}]\`)
  .join(" + ");

const previewLabel = resolved
  .map((entry) => \`\${entry.fullFormula} [\${entry.damageType}]\`)
  .join(", ");

const roll = new Roll(combinedFormula, actor?.getRollData?.() ?? {});
await roll.evaluate();
await roll.toMessage({
  speaker: ChatMessage.getSpeaker({ actor }),
  flavor: \`<strong>${escapeHtml(customLabel)}</strong> <small>(\${previewLabel})</small>\`
});`;
}

/* ============================================================================
 * Construtores das Abas (Diálogo Único - Foundry v14)
 * ========================================================================== */

function buildD20Section(actor) {
  if (!actor) {
    return {
      html: `<div class="${MODULE_ID}-warning">${escapeHtml(NO_ACTOR_MSG)}</div>`,
      compute: () => null
    };
  }

  const bt = readNumberProp(actor, "bt");
  const halfLevel = getHalfLevel(actor);

  const attrOptions = Object.fromEntries(
    Object.entries(D20_ATTRIBUTES).map(([key, label]) => [
      key,
      key === "none" ? label : `${label} (${formatSigned(readNumberProp(actor, key))})`
    ])
  );

  const trainingOptions = Object.fromEntries(
    Object.entries(TRAINING_TIERS).map(([key, { label, multiplier }]) => [
      key,
      `${label} (${formatSigned(bt * multiplier)})`
    ])
  );

  const modeOptions = Object.fromEntries(
    Object.entries(ROLL_MODES).map(([key, { label }]) => [key, label])
  );

  const html = `
    <div class="${MODULE_ID}-actor">Personagem: <strong>${escapeHtml(actor.name)}</strong></div>
    <div class="${MODULE_ID}-field">
      <label for="${MODULE_ID}-d20-attr">Atributo</label>
      <select id="${MODULE_ID}-d20-attr" name="d20_attribute">${buildOptionsHtml(attrOptions, "none")}</select>
    </div>
    <div class="${MODULE_ID}-field">
      <label for="${MODULE_ID}-d20-training">Treinamento (BT: ${bt})</label>
      <select id="${MODULE_ID}-d20-training" name="d20_training">${buildOptionsHtml(trainingOptions, "untrained")}</select>
    </div>
    <label class="${MODULE_ID}-checkbox">
      <input type="checkbox" name="d20_useHalfLevel" checked />
      <span>Soma metade do nível? (${formatSigned(halfLevel)})</span>
    </label>
    <div class="${MODULE_ID}-field">
      <label for="${MODULE_ID}-d20-mode">Modo de Rolagem</label>
      <select id="${MODULE_ID}-d20-mode" name="d20_mode">${buildOptionsHtml(modeOptions, "normal")}</select>
    </div>
    <div class="${MODULE_ID}-field">
      <label for="${MODULE_ID}-d20-bonus">Bônus Manual</label>
      <input id="${MODULE_ID}-d20-bonus" type="number" name="d20_bonus" value="0" step="1" />
    </div>
    <div class="${MODULE_ID}-field">
      <label for="${MODULE_ID}-d20-label">Rótulo Personalizado</label>
      <input id="${MODULE_ID}-d20-label" type="text" name="d20_customLabel" placeholder="Opcional" />
    </div>
    <div class="${MODULE_ID}-field">
      <label>Prévia da Fórmula</label>
      <div class="${MODULE_ID}-preview" data-preview="d20"></div>
    </div>
    <button type="button" class="${MODULE_ID}-export-btn" data-action="export-d20-macro">
      <i class="fa-solid fa-file-export"></i>
      <span>Salvar Rolamento Atual</span>
    </button>
  `;

  const compute = (getVal) => {
    const attrKey = getVal("d20_attribute") || "none";
    const trainingKey = getVal("d20_training") || "untrained";
    const modeKey = getVal("d20_mode") || "normal";
    const useHalfLevel = Boolean(getVal("d20_useHalfLevel"));
    const manualBonus = Number(getVal("d20_bonus")) || 0;
    const customLabel = String(getVal("d20_customLabel") || "").trim();

    const attrVal = attrKey === "none" ? 0 : readNumberProp(actor, attrKey);
    const tier = TRAINING_TIERS[trainingKey] ?? TRAINING_TIERS.untrained;
    const trainingVal = bt * tier.multiplier;
    const dice = (ROLL_MODES[modeKey] ?? ROLL_MODES.normal).dice;

    const formula = buildFormula(dice, [
      { value: attrVal, tag: D20_ATTRIBUTES[attrKey] ?? attrKey },
      { value: trainingVal, tag: tier.label },
      { value: useHalfLevel ? halfLevel : 0, tag: "Metade do Nível" },
      { value: manualBonus, tag: "Bônus" }
    ]);

    const baseTitle =
      customLabel || (attrKey !== "none" ? `Teste de ${D20_ATTRIBUTES[attrKey]}` : "Teste d20");
    const flavor = `<strong>${escapeHtml(baseTitle)}</strong> <small>(${escapeHtml(ROLL_MODES[modeKey]?.label ?? "Normal")})</small>`;
    return { formula, flavor };
  };

  return { html, compute };
}

function buildSkillSection(actor) {
  if (!actor) {
    return {
      html: `<div class="${MODULE_ID}-warning">${escapeHtml(NO_ACTOR_MSG)}</div>`,
      compute: () => null
    };
  }

  const skillLabels = getSkillLabels(actor);

  const skillOptions = Object.fromEntries(
    Object.entries(skillLabels).map(([key, label]) => [
      key,
      `${label} (${formatSigned(readNumberProp(actor, key))})`
    ])
  );

  const attrOptions = Object.fromEntries(
    Object.entries(ATTRIBUTES).map(([key, label]) => [
      key,
      `${label} (${formatSigned(readNumberProp(actor, key))})`
    ])
  );

  const modeOptions = Object.fromEntries(
    Object.entries(ROLL_MODES).map(([key, { label }]) => [key, label])
  );

  const html = `
    <div class="${MODULE_ID}-actor">Personagem: <strong>${escapeHtml(actor.name)}</strong></div>
    <div class="${MODULE_ID}-field">
      <label for="${MODULE_ID}-skill-key">Perícia</label>
      <select id="${MODULE_ID}-skill-key" name="skill_key">${buildOptionsHtml(skillOptions, "atn")}</select>
    </div>
    <div class="${MODULE_ID}-field">
      <label for="${MODULE_ID}-skill-attr">Atributo</label>
      <select id="${MODULE_ID}-skill-attr" name="skill_attribute">${buildOptionsHtml(attrOptions, "sentidos")}</select>
    </div>
    <div class="${MODULE_ID}-field">
      <label for="${MODULE_ID}-skill-mode">Modo de Rolagem</label>
      <select id="${MODULE_ID}-skill-mode" name="skill_mode">${buildOptionsHtml(modeOptions, "normal")}</select>
    </div>
    <div class="${MODULE_ID}-field">
      <label for="${MODULE_ID}-skill-bonus">Bônus Manual</label>
      <input id="${MODULE_ID}-skill-bonus" type="number" name="skill_bonus" value="0" step="1" />
    </div>
    <div class="${MODULE_ID}-field">
      <label for="${MODULE_ID}-skill-label">Rótulo Personalizado</label>
      <input id="${MODULE_ID}-skill-label" type="text" name="skill_customLabel" placeholder="Opcional" />
    </div>
    <div class="${MODULE_ID}-field">
      <label>Prévia da Fórmula</label>
      <div class="${MODULE_ID}-preview" data-preview="skill"></div>
    </div>
  `;

  const compute = (getVal) => {
    const skillKey = getVal("skill_key") || "atn";
    const attrKey = getVal("skill_attribute") || "sentidos";
    const modeKey = getVal("skill_mode") || "normal";
    const manualBonus = Number(getVal("skill_bonus")) || 0;
    const customLabel = String(getVal("skill_customLabel") || "").trim();

    const skillName = skillLabels[skillKey] ?? skillKey;
    const attrName = ATTRIBUTES[attrKey] ?? attrKey;
    const skillVal = readNumberProp(actor, skillKey);
    const attrVal = readNumberProp(actor, attrKey);
    const dice = (ROLL_MODES[modeKey] ?? ROLL_MODES.normal).dice;

    const formula = buildFormula(dice, [
      { value: skillVal, tag: skillName },
      { value: attrVal, tag: attrName },
      { value: manualBonus, tag: "Bônus" }
    ]);

    const baseTitle = customLabel || `Teste de ${skillName} (${attrName})`;
    const flavor = `<strong>${escapeHtml(baseTitle)}</strong> <small>(${escapeHtml(ROLL_MODES[modeKey]?.label ?? "Normal")})</small>`;
    return { formula, flavor };
  };

  return { html, compute };
}

function buildDamageSection(actor) {
  const getAttributeMod = (attrKey) => {
    if (!attrKey || !actor) return 0;
    return readNumberProp(actor, attrKey);
  };

  const attributeOptionsHtml = [
    '<option value="">Nenhum Atributo</option>',
    ...Object.entries(ATTRIBUTES).map(([key, label]) => {
      const value = getAttributeMod(key);
      return `<option value="${escapeHtml(key)}">${escapeHtml(label)} (${formatPositiveSigned(value)})</option>`;
    })
  ].join("");

  const toDamageOptions = (list) =>
    list.map((type) => `<option value="${escapeHtml(type)}">${escapeHtml(type)}</option>`).join("");

  const damageOptionsHtml = `
    ${toDamageOptions(PHYSICAL_DAMAGE_TYPES)}
    <hr />
    ${toDamageOptions(OTHER_DAMAGE_TYPES)}
  `;

  const createRowHtml = (isFirst = false) => `
    <div class="${MODULE_ID}-damage-grid ${MODULE_ID}-damage-row">
      <input
        type="text"
        name="damage_formula"
        class="damage-formula"
        value="${isFirst ? "1d8" : ""}"
        placeholder="Ex: 2d6 + 4"
      />
      <select name="damage_attribute" class="damage-attribute">
        ${attributeOptionsHtml}
      </select>
      <select name="damage_type" class="damage-type">
        ${damageOptionsHtml}
      </select>
      ${
        isFirst
          ? '<div aria-hidden="true"></div>'
          : `<button
              type="button"
              class="${MODULE_ID}-damage-remove"
              title="Remover fórmula"
            >
              <i class="fa-solid fa-xmark"></i>
            </button>`
      }
    </div>
  `;

  const headerNotice = actor
    ? `<div class="${MODULE_ID}-actor">Personagem: <strong>${escapeHtml(actor.name)}</strong></div>`
    : `<div class="${MODULE_ID}-warning">Nenhum token selecionado ou personagem vinculado: atributos serão considerados 0.</div>`;

  const html = `
    ${headerNotice}
    <div class="${MODULE_ID}-damage-grid ${MODULE_ID}-damage-headers">
      <label>Fórmula de Dano</label>
      <label>Atributo</label>
      <label>Tipo de Dano</label>
      <div aria-hidden="true"></div>
    </div>
    <div class="${MODULE_ID}-damage-rows">
      ${createRowHtml(true)}
    </div>
    <div>
      <button
        type="button"
        class="${MODULE_ID}-damage-add"
        title="Adicionar outra fórmula de dano (máx. ${MAX_DAMAGE_ROWS})"
      >
        <i class="fa-solid fa-plus"></i>
      </button>
    </div>
    <div class="${MODULE_ID}-field">
      <label for="${MODULE_ID}-damage-label">Rótulo Personalizado</label>
      <input id="${MODULE_ID}-damage-label" type="text" name="damage_customLabel" placeholder="Opcional" />
    </div>
    <div class="${MODULE_ID}-field">
      <label>Prévia da Fórmula</label>
      <div class="${MODULE_ID}-preview" data-preview="damage"></div>
    </div>
    <button type="button" class="${MODULE_ID}-export-btn" data-action="export-damage-macro">
      <i class="fa-solid fa-file-export"></i>
      <span>Salvar Rolamento Atual</span>
    </button>
  `;

  const resolveEntries = (entries) =>
    entries.map((entry) => {
      const mod = getAttributeMod(entry.attributeKey);
      const fullFormula = formatDamageEntryFormula(entry.formula, mod);
      return { ...entry, fullFormula };
    });

  return { html, createRowHtml, resolveEntries };
}

function buildResistanceSection(actor) {
  if (!actor) {
    return {
      html: `<div class="${MODULE_ID}-warning">${escapeHtml(NO_ACTOR_MSG)}</div>`,
      compute: () => null
    };
  }

  const resistanceOptions = Object.fromEntries(
    Object.entries(RESISTANCES).map(([key, { label, keys }]) => [
      key,
      `${label} (${formatSigned(readFirstNumberProp(actor, keys))})`
    ])
  );

  const modeOptions = Object.fromEntries(
    Object.entries(ROLL_MODES).map(([key, { label }]) => [key, label])
  );

  const html = `
    <div class="${MODULE_ID}-actor">Personagem: <strong>${escapeHtml(actor.name)}</strong></div>
    <div class="${MODULE_ID}-field">
      <label for="${MODULE_ID}-res-key">Resistência</label>
      <select id="${MODULE_ID}-res-key" name="res_key">${buildOptionsHtml(resistanceOptions, "esquiva")}</select>
    </div>
    <div class="${MODULE_ID}-field">
      <label for="${MODULE_ID}-res-mode">Modo de Rolagem</label>
      <select id="${MODULE_ID}-res-mode" name="res_mode">${buildOptionsHtml(modeOptions, "normal")}</select>
    </div>
    <div class="${MODULE_ID}-field">
      <label for="${MODULE_ID}-res-bonus">Bônus Manual</label>
      <input id="${MODULE_ID}-res-bonus" type="number" name="res_bonus" value="0" step="1" />
    </div>
    <div class="${MODULE_ID}-field">
      <label for="${MODULE_ID}-res-label">Rótulo Personalizado</label>
      <input id="${MODULE_ID}-res-label" type="text" name="res_customLabel" placeholder="Opcional" />
    </div>
    <div class="${MODULE_ID}-field">
      <label>Prévia da Fórmula</label>
      <div class="${MODULE_ID}-preview" data-preview="resistance"></div>
    </div>
  `;

  const compute = (getVal) => {
    const resKey = getVal("res_key") || "esquiva";
    const modeKey = getVal("res_mode") || "normal";
    const manualBonus = Number(getVal("res_bonus")) || 0;
    const customLabel = String(getVal("res_customLabel") || "").trim();

    const resEntry = RESISTANCES[resKey] ?? RESISTANCES.esquiva;
    const resVal = readFirstNumberProp(actor, resEntry.keys);
    const dice = (ROLL_MODES[modeKey] ?? ROLL_MODES.normal).dice;

    const formula = buildFormula(dice, [
      { value: resVal, tag: resEntry.label },
      { value: manualBonus, tag: "Bônus" }
    ]);

    const baseTitle = customLabel || `Teste de ${resEntry.label}`;
    const flavor = `<strong>${escapeHtml(baseTitle)}</strong> <small>(${escapeHtml(ROLL_MODES[modeKey]?.label ?? "Normal")})</small>`;
    return { formula, flavor };
  };

  return { html, compute };
}

function buildAttributesSection() {
  return `
    <div style="display: flex; flex-wrap: nowrap; align-items: center; justify-content: space-between; gap: 12px; padding: 4px 0;">
      <label for="atr-suplente" style="margin: 0; line-height: 1.2; white-space: nowrap; cursor: pointer;">Incluir Suplente (sétima rolagem)</label>
      <input type="checkbox" id="atr-suplente" name="atr_suplente" style="margin: 0; flex: 0 0 auto;" />
    </div>
  `;
}

async function rollAttributes(suplente) {
  const quantidade = suplente ? 7 : 6;
  const rolls = [];
  for (let i = 0; i < quantidade; i++) {
    const roll = new Roll("4d6dl1");
    await roll.evaluate();
    rolls.push(roll);
  }

  const calcularAtributo = (valor) => Math.max(-2, Math.floor((valor - 10) / 2));
  const formatarAtributo = (mod) => (mod > 0 ? `+${mod}` : `${mod}`);
  const estiloParaSoma = (soma) => (soma < 6 ? ' style="color: red;"' : "");

  const principais = rolls
    .slice(0, 6)
    .map((r) => r.total)
    .sort((a, b) => b - a);
  const atributos = principais.map(calcularAtributo);
  const atributosFormatados = atributos.map(formatarAtributo);
  const somaAtributos = atributos.reduce((acc, mod) => acc + mod, 0);

  const cellStyle = "text-align: center; padding: 5px 8px; line-height: 1;";

  let linhasTabela = principais
    .map(
      (valor, index) => `
        <tr>
          <td style="${cellStyle}">${valor}</td>
          <td style="${cellStyle}">${atributosFormatados[index]}</td>
        </tr>
      `
    )
    .join("");

  let notaSuplente = "";
  let linhaSomaSuplente = "";

  if (suplente) {
    notaSuplente = `<p style="font-size: 0.85em; margin-bottom: 6px; line-height: 1.25;">Se a Soma dos Atributos for inferior a 6, troque o menor valor pelo Suplente e faça a soma novamente. Se a nova soma ainda for insatisfatória, role novamente.</p>`;

    const valorSuplente = rolls[6].total;
    const atributoSuplente = formatarAtributo(calcularAtributo(valorSuplente));
    const suplenteCellStyle = `${cellStyle} color: #0000FF;`;

    linhasTabela += `
      <tr style="color: #0000FF;">
        <td style="${suplenteCellStyle}">${valorSuplente} (Suplente)</td>
        <td style="${suplenteCellStyle}">${atributoSuplente}</td>
      </tr>
    `;

    if (somaAtributos < 6) {
      const comSuplente = [...principais.slice(0, 5), valorSuplente];
      const somaComSuplente = comSuplente
        .map(calcularAtributo)
        .reduce((acc, mod) => acc + mod, 0);

      linhaSomaSuplente = `<p${estiloParaSoma(somaComSuplente)}><strong>Soma dos Atributos (Suplente):</strong> ${somaComSuplente}</p>`;
    }
  }

  const resumoHtml = `
    <div class="atributos-resumo">
      ${notaSuplente}
      <table style="width: 100%; border-collapse: collapse; text-align: center; margin-bottom: 6px;">
        <thead>
          <tr>
            <th style="${cellStyle}">Rolagens</th>
            <th style="${cellStyle}">Atributos</th>
          </tr>
        </thead>
        <tbody>
          ${linhasTabela}
        </tbody>
      </table>
      <p${estiloParaSoma(somaAtributos)}><strong>Soma dos Atributos:</strong> ${somaAtributos}</p>
      ${linhaSomaSuplente}
    </div>
  `;

  const message = new ChatMessage({
    speaker: ChatMessage.getSpeaker(),
    flavor: suplente
      ? "Rolagem de Atributos (6× 4d6dl1 + Suplente)"
      : "Rolagem de Atributos (6× 4d6dl1)",
    content: resumoHtml,
    rolls,
    sound: CONFIG.sounds.dice
  });

  message.applyMode(game.settings.get("core", "messageMode"));

  const messageData = message.toObject();
  messageData.rolls = rolls;
  await ChatMessage.create(messageData);
}

async function openRollsDialog() {
  const DialogV2 = foundry?.applications?.api?.DialogV2;
  if (!DialogV2?.wait) {
    ui.notifications.error("DialogV2 não disponível nesta versão do Foundry VTT.");
    return;
  }

  const actor = getActiveActor();
  const d20Section = buildD20Section(actor);
  const skillSection = buildSkillSection(actor);
  const damageSection = buildDamageSection(actor);
  const resistanceSection = buildResistanceSection(actor);
  const attributesHtml = buildAttributesSection();

  const tabs = [
    { id: "saved", label: "Salvos", content: `<div id="${MODULE_ID}-saved-container">${renderSavedRollsHtml()}</div>` },
    { id: "d20", label: "Teste d20", content: d20Section.html },
    { id: "skill", label: "Perícia", content: skillSection.html },
    { id: "damage", label: "Dano", content: damageSection.html },
    { id: "resistance", label: "Resistência", content: resistanceSection.html },
    { id: "attributes", label: "Atributos", content: attributesHtml }
  ];

  const storedTab = globalThis?.localStorage?.getItem(`${MODULE_ID}.lastActiveTab`);
  const defaultTab = tabs.some((t) => t.id === storedTab) ? storedTab : "d20";

  const tabsNavHtml = tabs
    .map(({ id, label }) => {
      const isActive = id === defaultTab;
      return `<button type="button" class="${MODULE_ID}-tab${isActive ? " is-active" : ""}" data-tab="${id}" role="tab" aria-selected="${isActive}">${escapeHtml(label)}</button>`;
    })
    .join("");

  const tabsPanelsHtml = tabs
    .map(({ id, content }) => {
      const isActive = id === defaultTab;
      return `<section class="${MODULE_ID}-tab-panel${isActive ? " is-active" : ""}" data-tab-panel="${id}" role="tabpanel">${content}</section>`;
    })
    .join("");

  const dialogContent = `
    <div class="${MODULE_ID}-dialog">
      <input type="hidden" name="activeTab" value="${defaultTab}" />
      <nav class="${MODULE_ID}-tabs" role="tablist">${tabsNavHtml}</nav>
      ${tabsPanelsHtml}
    </div>
  `;

  const submitted = await DialogV2.wait({
    window: {
      title: "Rolamentos",
      icon: "fa-solid fa-dice-d20"
    },
    position: {
      width: defaultTab === "saved" ? 700 : defaultTab === "damage" ? 590 : 420
    },
    content: dialogContent,
    rejectClose: false,
    buttons: [
      {
        action: "roll",
        label: "Rolar",
        icon: "fa-solid fa-dice-d20",
        default: true,
        callback: (_event, button) => {
          const form = button.form ?? button.closest("form");
          return form ? { action: "roll", formData: new FormData(form) } : null;
        }
      },
      {
        action: "cancel",
        label: "Cancelar",
        icon: "fa-solid fa-xmark"
      }
    ],
    render: (_event, dialog) => {
      const root = dialog?.element ?? dialog;
      const form = root?.querySelector("form") ?? root?.querySelector(`.${MODULE_ID}-dialog`);
      if (!form) return;

      const activeTabInput = form.querySelector('input[name="activeTab"]');
      const tabButtons = Array.from(form.querySelectorAll(`.${MODULE_ID}-tab`));
      const tabPanels = Array.from(form.querySelectorAll(`.${MODULE_ID}-tab-panel`));

      const damageRowsContainer = form.querySelector(`.${MODULE_ID}-damage-rows`);
      const damageAddButton = form.querySelector(`.${MODULE_ID}-damage-add`);
      const damagePreviewEl = form.querySelector('[data-preview="damage"]');
      const exportD20Btn = form.querySelector('[data-action="export-d20-macro"]');
      const exportDamageBtn = form.querySelector('[data-action="export-damage-macro"]');

      const getFormVal = (name) => {
        const el = form.querySelector(`[name="${name}"]`);
        return el?.type === "checkbox" ? el.checked : el?.value;
      };

      const readDamageRowEntries = () => {
        if (!damageRowsContainer) return [];
        const rows = Array.from(damageRowsContainer.querySelectorAll(`.${MODULE_ID}-damage-row`));
        return rows.map((row) => ({
          formula: row.querySelector(".damage-formula").value.trim(),
          attributeKey: row.querySelector(".damage-attribute").value,
          damageType: row.querySelector(".damage-type").value
        }));
      };

      if (exportD20Btn) {
        exportD20Btn.addEventListener("click", () => {
          const customLabel = String(getFormVal("d20_customLabel") || "").trim();
          if (!customLabel) {
            ui.notifications.warn("Preencha o Rótulo Personalizado antes de exportar como macro.");
            form.querySelector('[name="d20_customLabel"]')?.focus();
            return;
          }

          const attrKey = getFormVal("d20_attribute") || "none";
          const trainingKey = getFormVal("d20_training") || "untrained";
          const useHalfLevel = Boolean(getFormVal("d20_useHalfLevel"));
          const manualBonus = Number(getFormVal("d20_bonus")) || 0;
          const tier = TRAINING_TIERS[trainingKey] ?? TRAINING_TIERS.untrained;

          const command = buildD20MacroCommand({
            attrKey,
            attrLabel: D20_ATTRIBUTES[attrKey] ?? attrKey,
            trainingLabel: tier.label,
            trainingMultiplier: tier.multiplier,
            useHalfLevel,
            manualBonus,
            customLabel
          });

          const previewFormula = buildSavedD20Preview({
            attrKey,
            trainingKey,
            useHalfLevel,
            manualBonus
          });

          addSavedRoll({
            type: "d20",
            label: customLabel,
            formula: previewFormula,
            icon: "icons/svg/d20.svg",
            command
          });
          const savedContainer = form.querySelector(`#${MODULE_ID}-saved-container`);
          if (savedContainer) savedContainer.innerHTML = renderSavedRollsHtml();
          ui.notifications.info(`Rolamento "${customLabel}" salvo na aba Salvos.`);
        });
      }

      if (exportDamageBtn) {
        exportDamageBtn.addEventListener("click", () => {
          const customLabel = String(getFormVal("damage_customLabel") || "").trim();
          if (!customLabel) {
            ui.notifications.warn("Preencha o Rótulo Personalizado antes de exportar como macro.");
            form.querySelector('[name="damage_customLabel"]')?.focus();
            return;
          }

          const entries = readDamageRowEntries();
          const invalidEntry = entries.find((entry) => entry.formula && !Roll.validate(entry.formula));
          if (invalidEntry) {
            ui.notifications.warn(`Fórmula de rolagem inválida: "${invalidEntry.formula}".`);
            return;
          }

          const validEntries = entries.filter((entry) => entry.formula.length > 0);
          if (validEntries.length === 0) {
            ui.notifications.warn("Digite pelo menos uma fórmula de dano antes de exportar.");
            return;
          }

          const command = buildDamageMacroCommand({
            entries: validEntries,
            customLabel
          });

          const previewFormula = buildSavedDamagePreview(validEntries);

          addSavedRoll({
            type: "damage",
            label: customLabel,
            formula: previewFormula,
            icon: "icons/svg/sword.svg",
            command
          });
          const savedContainer = form.querySelector(`#${MODULE_ID}-saved-container`);
          if (savedContainer) savedContainer.innerHTML = renderSavedRollsHtml();
          ui.notifications.info(`Rolamento "${customLabel}" salvo na aba Salvos.`);
        });
      }

      const savedContainer = form.querySelector(`#${MODULE_ID}-saved-container`);
      if (savedContainer) {
        savedContainer.addEventListener("click", (event) => {
          const iconBtn = event.target?.closest?.('[data-action="pick-saved-icon"]');
          if (iconBtn) {
            const savedId = iconBtn.getAttribute("data-saved-id");
            const item = loadSavedRolls().find((entry) => entry.id === savedId);
            const FilePickerImpl =
              foundry?.applications?.apps?.FilePicker?.implementation ?? globalThis.FilePicker;
            if (!FilePickerImpl) {
              ui.notifications?.warn("Seletor de arquivos não disponível.");
              return;
            }
            const picker = new FilePickerImpl({
              type: "image",
              current: item?.icon || "icons/svg/dice-target.svg",
              callback: (path) => {
                if (!path || !savedId) return;
                updateSavedRollIcon(savedId, path);
                const imgEl = iconBtn.querySelector(`.${MODULE_ID}-saved-icon`);
                if (imgEl) imgEl.src = path;
              }
            });
            void picker.browse();
            return;
          }

          const vdBtn = event.target?.closest?.('[data-action="toggle-saved-vd"]');
          if (vdBtn) {
            const toggle = vdBtn.closest(`.${MODULE_ID}-saved-vd-toggle`);
            const wasSelected = vdBtn.classList.contains("is-selected");
            if (toggle) {
              for (const btn of toggle.querySelectorAll(`.${MODULE_ID}-saved-vd-btn`)) {
                btn.classList.remove("is-selected");
                btn.setAttribute("aria-pressed", "false");
              }
            }
            if (!wasSelected) {
              vdBtn.classList.add("is-selected");
              vdBtn.setAttribute("aria-pressed", "true");
            }
            return;
          }

          const multBtn = event.target?.closest?.('[data-action="toggle-saved-mult"]');
          if (multBtn) {
            const toggle = multBtn.closest(`.${MODULE_ID}-saved-mult-toggle`);
            const wasSelected = multBtn.classList.contains("is-selected");
            if (toggle) {
              for (const btn of toggle.querySelectorAll(`.${MODULE_ID}-saved-mult-btn`)) {
                btn.classList.remove("is-selected");
                btn.setAttribute("aria-pressed", "false");
              }
            }
            if (!wasSelected) {
              multBtn.classList.add("is-selected");
              multBtn.setAttribute("aria-pressed", "true");
            }
            return;
          }

          const deleteBtn = event.target?.closest?.('[data-action="delete-saved-roll"]');
          if (deleteBtn) {
            const savedId = deleteBtn.getAttribute("data-saved-id");
            if (savedId) {
              removeSavedRoll(savedId);
              savedContainer.innerHTML = renderSavedRollsHtml();
              if (typeof dialog?.setPosition === "function") {
                dialog.setPosition({ height: "auto" });
              }
            }
            return;
          }

          const readSavedItemState = (btnEl) => {
            const itemEl = btnEl.closest(`.${MODULE_ID}-saved-item`);
            const selectedVd = itemEl
              ?.querySelector(`.${MODULE_ID}-saved-vd-btn.is-selected`)
              ?.getAttribute("data-vd");
            const rollMode =
              selectedVd === "advantage" || selectedVd === "disadvantage"
                ? selectedVd
                : "normal";
            const selectedMult = itemEl
              ?.querySelector(`.${MODULE_ID}-saved-mult-btn.is-selected`)
              ?.getAttribute("data-mult");
            const damageMultiplier = Number(selectedMult) || 1;
            return { rollMode, damageMultiplier };
          };

          const exportBtn = event.target?.closest?.('[data-action="export-saved-macro"]');
          if (exportBtn) {
            const savedId = exportBtn.getAttribute("data-saved-id");
            const item = loadSavedRolls().find((entry) => entry.id === savedId);
            if (!item?.command) return;

            const { rollMode, damageMultiplier } = readSavedItemState(exportBtn);
            let macroTag = "";
            if (isSavedDamageItem(item)) {
              if (damageMultiplier > 1) macroTag = `[Crítico x${damageMultiplier}]`;
            } else {
              if (rollMode === "advantage") macroTag = "[Vantagem]";
              else if (rollMode === "disadvantage") macroTag = "[Desvantagem]";
            }
            const macroName = macroTag ? `${item.label} ${macroTag}` : item.label;

            const macroCommand = `const rollMode = ${JSON.stringify(rollMode)};\nconst damageMultiplier = ${JSON.stringify(damageMultiplier)};\n${item.command}`;
            void runAction(() =>
              createAndAssignHotbarMacro(
                macroName,
                macroCommand,
                item.icon || "icons/svg/dice-target.svg"
              )
            );
            return;
          }

          const runBtn = event.target?.closest?.('[data-action="run-saved-roll"]');
          if (!runBtn) return;
          const savedId = runBtn.getAttribute("data-saved-id");
          const item = loadSavedRolls().find((entry) => entry.id === savedId);
          if (!item?.command) return;

          const { rollMode, damageMultiplier } = readSavedItemState(runBtn);

          const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;
          void runAction(() =>
            new AsyncFunction("rollMode", "damageMultiplier", item.command)(
              rollMode,
              damageMultiplier
            )
          );
        });
      }

      const updateDamageAddState = () => {
        if (!damageRowsContainer || !damageAddButton) return;
        const count = damageRowsContainer.querySelectorAll(`.${MODULE_ID}-damage-row`).length;
        const reachedLimit = count >= MAX_DAMAGE_ROWS;
        damageAddButton.disabled = reachedLimit;
        damageAddButton.title = reachedLimit
          ? `Limite máximo de ${MAX_DAMAGE_ROWS} fórmulas atingido`
          : `Adicionar outra fórmula de dano (${count}/${MAX_DAMAGE_ROWS})`;
      };

      const updateDamagePreview = () => {
        if (!damageRowsContainer || !damagePreviewEl) return;
        const entries = readDamageRowEntries().filter((entry) => entry.formula.length > 0);

        damagePreviewEl.replaceChildren();

        if (entries.length === 0) {
          const emptyMsg = document.createElement("span");
          emptyMsg.style.opacity = "0.7";
          emptyMsg.textContent = "Digite uma fórmula de dano...";
          damagePreviewEl.appendChild(emptyMsg);
          return;
        }

        const resolved = damageSection.resolveEntries(entries);
        resolved.forEach((entry, index) => {
          if (index > 0) {
            damagePreviewEl.appendChild(document.createTextNode(", "));
          }
          const item = document.createElement("span");
          if (Roll.validate(entry.formula)) {
            item.textContent = `${entry.fullFormula} [${entry.damageType}]`;
          } else {
            item.style.color = "#ff6b6b";
            item.textContent = `${entry.formula} (inválida) [${entry.damageType}]`;
          }
          damagePreviewEl.appendChild(item);
        });
      };

      const bindDamageRowRemove = (row) => {
        const removeBtn = row.querySelector(`.${MODULE_ID}-damage-remove`);
        if (!removeBtn) return;
        removeBtn.addEventListener("click", () => {
          row.remove();
          updateDamageAddState();
          updateDamagePreview();
          if (typeof dialog?.setPosition === "function") {
            dialog.setPosition({ height: "auto" });
          }
        });
      };

      if (damageAddButton && damageRowsContainer) {
        damageAddButton.addEventListener("click", () => {
          const count = damageRowsContainer.querySelectorAll(`.${MODULE_ID}-damage-row`).length;
          if (count >= MAX_DAMAGE_ROWS) return;

          damageRowsContainer.insertAdjacentHTML("beforeend", damageSection.createRowHtml(false));
          const newRow = damageRowsContainer.lastElementChild;
          bindDamageRowRemove(newRow);
          newRow.querySelector(".damage-formula")?.focus();

          updateDamageAddState();
          updateDamagePreview();
          if (typeof dialog?.setPosition === "function") {
            dialog.setPosition({ height: "auto" });
          }
        });
        updateDamageAddState();
      }

      const updatePreviews = () => {
        const previewConfigs = [
          ["d20", d20Section.compute],
          ["skill", skillSection.compute],
          ["resistance", resistanceSection.compute]
        ];
        for (const [key, computeFn] of previewConfigs) {
          const previewEl = form.querySelector(`[data-preview="${key}"]`);
          if (!previewEl) continue;
          const result = computeFn(getFormVal);
          if (result) previewEl.textContent = result.formula;
        }
        updateDamagePreview();
      };

      const switchTab = (tabId) => {
        if (activeTabInput) activeTabInput.value = tabId;
      globalThis?.localStorage?.setItem(`${MODULE_ID}.lastActiveTab`, tabId);
        for (const btn of tabButtons) {
          const active = btn.dataset.tab === tabId;
          btn.classList.toggle("is-active", active);
          btn.setAttribute("aria-selected", String(active));
        }
        for (const panel of tabPanels) {
          panel.classList.toggle("is-active", panel.dataset.tabPanel === tabId);
        }
        if (typeof dialog?.setPosition === "function") {
          dialog.setPosition({
            width: tabId === "saved" ? 700 : tabId === "damage" ? 590 : 420,
            height: "auto"
          });
        }
      };

      for (const btn of tabButtons) {
        btn.addEventListener("click", () => switchTab(btn.dataset.tab));
      }

      form.addEventListener("input", updatePreviews);
      form.addEventListener("change", updatePreviews);
      updatePreviews();
    }
  });

  if (!submitted || submitted.action !== "roll" || !submitted.formData) return;

  const { formData } = submitted;
  const activeTab = formData.get("activeTab") || defaultTab;

  if (activeTab === "attributes") {
    await rollAttributes(formData.has("atr_suplente"));
    return;
  }

  if (activeTab === "damage") {
    const formulas = formData.getAll("damage_formula");
    const attrs = formData.getAll("damage_attribute");
    const types = formData.getAll("damage_type");
    const customLabel = String(formData.get("damage_customLabel") || "").trim();

    const entries = formulas.map((f, index) => ({
      formula: String(f || "").trim(),
      attributeKey: String(attrs[index] || ""),
      damageType: String(types[index] || "Corte")
    }));

    const invalidEntry = entries.find((entry) => entry.formula && !Roll.validate(entry.formula));
    if (invalidEntry) {
      ui.notifications.warn(`Fórmula de rolagem inválida: "${invalidEntry.formula}".`);
      return;
    }

    const validEntries = entries.filter((entry) => entry.formula.length > 0);
    if (validEntries.length === 0) {
      ui.notifications.warn("Digite pelo menos uma fórmula de dano.");
      return;
    }

    const resolved = damageSection.resolveEntries(validEntries);
    const combinedFormula = resolved
      .map((entry) => `(${entry.fullFormula})[${entry.damageType}]`)
      .join(" + ");
    const previewLabel = resolved
      .map((entry) => `${entry.fullFormula} [${entry.damageType}]`)
      .join(", ");

    const flavor = customLabel
      ? `<strong>${escapeHtml(customLabel)}</strong> <small>(${escapeHtml(previewLabel)})</small>`
      : `<strong>Dano:</strong> ${escapeHtml(previewLabel)}`;

    const roll = new Roll(combinedFormula, actor?.getRollData?.() ?? {});
    await roll.evaluate();
    await roll.toMessage({
      speaker: ChatMessage.getSpeaker({ actor }),
      flavor
    });
    return;
  }

  if (!actor) {
    ui.notifications.warn(NO_ACTOR_MSG);
    return;
  }

  const getSubmittedVal = (name) =>
    name === "d20_useHalfLevel" ? formData.has(name) : formData.get(name);

  const computeMap = {
    d20: d20Section.compute,
    skill: skillSection.compute,
    resistance: resistanceSection.compute
  };

  const result = computeMap[activeTab]?.(getSubmittedVal);
  if (!result) return;

  const roll = new Roll(result.formula);
  await roll.evaluate();
  await roll.toMessage({
    speaker: ChatMessage.getSpeaker({ actor }),
    flavor: result.flavor
  });
}

/* ============================================================================
 * Botão na Barra Lateral Esquerda (Token Controls - Foundry v14)
 * ========================================================================== */

async function runAction(handler) {
  try {
    await handler();
  } catch (err) {
    console.error(`[${MODULE_ID}] Erro ao executar ação:`, err);
    ui.notifications?.error(`Erro no módulo ${MODULE_ID}: ${err?.message ?? err}`);
  }
}

Hooks.on("getSceneControlButtons", (controls) => {
  const tokenControl = controls.tokens ?? controls.token;
  if (!tokenControl?.tools) return;

  const maxOrder = Object.values(tokenControl.tools).reduce(
    (max, tool) => (Number.isFinite(tool?.order) && tool.order > max ? tool.order : max),
    -1
  );

  tokenControl.tools.rolamentos = {
    name: "rolamentos",
    title: "Rolamentos",
    icon: "fa-solid fa-dice-d20",
    order: maxOrder + 1,
    button: true,
    visible: true,
    onChange: () => {
      void runAction(openRollsDialog);
    }
  };
});
