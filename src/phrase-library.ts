import { createId } from "./id";

export type TextPresetId = "editorial" | "impact" | "minimal";

export type TextPreset = {
  id: TextPresetId;
  label: string;
  fontSize: number;
  weight: number;
  align: "left" | "center";
  uppercase: boolean;
  background: "solid" | "transparent";
};

export type PhraseTemplate = {
  id: string;
  title: string;
  text: string;
  category: string;
  presetId: TextPresetId;
  archived: boolean;
  updatedAt: number;
};

export type ClipTextAssignment = {
  templateId: string | null;
  text: string;
  presetId: TextPresetId;
};

export const TEXT_PRESETS: TextPreset[] = [
  {
    id: "editorial",
    label: "Éditorial",
    fontSize: 24,
    weight: 650,
    align: "left",
    uppercase: false,
    background: "solid",
  },
  {
    id: "impact",
    label: "Impact",
    fontSize: 30,
    weight: 800,
    align: "center",
    uppercase: true,
    background: "solid",
  },
  {
    id: "minimal",
    label: "Minimal",
    fontSize: 20,
    weight: 550,
    align: "center",
    uppercase: false,
    background: "transparent",
  },
];

export const DEFAULT_CATEGORIES = ["Accroche", "Présentation", "Découverte", "Promotion", "Autre"];
export const PHRASE_LIBRARY_KEY = "eds-studio-phrase-library-v1";

export function createPhraseTemplate(
  input: Omit<PhraseTemplate, "id" | "archived" | "updatedAt">,
  id: string = createId(),
): PhraseTemplate {
  return { ...input, id, archived: false, updatedAt: Date.now() };
}

export function duplicatePhraseTemplate(
  template: PhraseTemplate,
  id: string = crypto.randomUUID(),
): PhraseTemplate {
  return {
    ...template,
    id,
    title: `${template.title} (copie)`,
    archived: false,
    updatedAt: Date.now(),
  };
}

export function updatePhraseTemplate(
  template: PhraseTemplate,
  patch: Partial<Pick<PhraseTemplate, "title" | "text" | "category" | "presetId">>,
): PhraseTemplate {
  return { ...template, ...patch, updatedAt: Date.now() };
}

export function readPhraseLibrary(
  storage: Pick<Storage, "getItem"> = localStorage,
): PhraseTemplate[] {
  try {
    const raw = storage.getItem(PHRASE_LIBRARY_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is PhraseTemplate =>
        !!item &&
        typeof item === "object" &&
        typeof item.id === "string" &&
        typeof item.title === "string" &&
        typeof item.text === "string" &&
        typeof item.category === "string" &&
        ["editorial", "impact", "minimal"].includes(item.presetId) &&
        typeof item.archived === "boolean" &&
        typeof item.updatedAt === "number",
    );
  } catch {
    return [];
  }
}

export function writePhraseLibrary(
  templates: PhraseTemplate[],
  storage: Pick<Storage, "setItem"> = localStorage,
): boolean {
  try {
    storage.setItem(PHRASE_LIBRARY_KEY, JSON.stringify(templates));
    return true;
  } catch {
    return false;
  }
}
