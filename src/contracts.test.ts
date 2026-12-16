import * as assert from "node:assert/strict";
import * as fs from "node:fs";
import * as path from "node:path";
import { test } from "node:test";

import {
  EDITOR_ONLY_LANGUAGE_IDS,
  SETTINGS,
  languageClientOptions,
} from "./contracts";

void test("client languages and consumed settings match package contributions", () => {
  const manifest = JSON.parse(
    fs.readFileSync(path.join(__dirname, "../package.json"), "utf8"),
  );
  const contributions = manifest.contributes;
  const clientOptions = languageClientOptions(() => ({}));

  const contributedLanguages: string[] = contributions.languages.map(
    (language: { id: string }) => language.id,
  );
  const editorOnly: readonly string[] = EDITOR_ONLY_LANGUAGE_IDS;

  for (const id of editorOnly) {
    assert.ok(
      contributedLanguages.includes(id),
      `Editor-only language ${id} is not contributed`,
    );
  }

  assert.deepEqual(
    clientOptions.documentSelector.map(({ language }) => language),
    contributedLanguages.filter((id) => !editorOnly.includes(id)),
  );

  const contributedSettings = Object.assign(
    {},
    ...contributions.configuration.map(
      (section: { properties: Record<string, unknown> }) => section.properties,
    ),
  ) as Record<string, { default?: unknown }>;

  for (const setting of Object.values(SETTINGS)) {
    const contribution =
      contributedSettings[
        `${clientOptions.synchronize.configurationSection}.${setting.key}`
      ];
    assert.ok(contribution, `Missing package contribution for ${setting.key}`);
    assert.equal(contribution.default, setting.default);
  }
});

void test("initialization options read the settings on every start", () => {
  let target = "elements";
  const options = languageClientOptions(() => ({ target }));
  target = "bitcoin";

  const initializationOptions = options.initializationOptions();

  assert.deepEqual(initializationOptions, {
    simplicityhl: { target: "bitcoin" },
  });
});
