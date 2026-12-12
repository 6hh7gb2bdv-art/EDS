import { describe, expect, it } from "vitest";
import {
  createPhraseTemplate,
  duplicatePhraseTemplate,
  readPhraseLibrary,
  updatePhraseTemplate,
  writePhraseLibrary,
  type PhraseTemplate,
} from "./phrase-library";

function memoryStorage() {
  const values = new Map<string, string>();
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => values.set(key, value),
  };
}

describe("phrase library", () => {
  it("creates templates with defaults", () => {
    const phrase = createPhraseTemplate(
      {
        title: "Hook",
        text: "À découvrir",
        category: "Accroche",
        presetId: "impact",
      },
      "p1",
    );
    expect(phrase).toMatchObject({ id: "p1", archived: false, presetId: "impact" });
  });

  it("duplicates without carrying archived status", () => {
    const source: PhraseTemplate = {
      id: "p1",
      title: "Hook",
      text: "Texte",
      category: "Accroche",
      presetId: "editorial",
      archived: true,
      updatedAt: 1,
    };
    expect(duplicatePhraseTemplate(source, "p2")).toMatchObject({
      id: "p2",
      title: "Hook (copie)",
      archived: false,
    });
  });

  it("updates editable fields without changing identity", () => {
    const source = createPhraseTemplate(
      { title: "A", text: "B", category: "Autre", presetId: "minimal" },
      "p1",
    );
    expect(updatePhraseTemplate(source, { text: "C" })).toMatchObject({ id: "p1", text: "C" });
  });

  it("persists and restores valid templates", () => {
    const storage = memoryStorage();
    const source = [
      createPhraseTemplate(
        { title: "Hook", text: "Texte", category: "Accroche", presetId: "impact" },
        "p1",
      ),
    ];
    expect(writePhraseLibrary(source, storage)).toBe(true);
    expect(readPhraseLibrary(storage)).toEqual(source);
  });

  it("ignores malformed persisted data", () => {
    const storage = memoryStorage();
    storage.setItem("eds-studio-phrase-library-v1", "{bad");
    expect(readPhraseLibrary(storage)).toEqual([]);
  });
});
