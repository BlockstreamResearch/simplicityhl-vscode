import * as assert from "node:assert/strict";
import * as fs from "node:fs";
import * as path from "node:path";
import { test } from "node:test";

import { LANGUAGE_IDS, SETTINGS, languageClientOptions } from "./contracts";

void test("client languages and consumed settings match package contributions", () => {
  const manifest = JSON.parse(
    fs.readFileSync(path.join(__dirname, "../package.json"), "utf8"),
  );
  const contributions = manifest.contributes;
  const clientOptions = languageClientOptions({
    imports: true,
    enums: false,
    rawHash: false,
  });

  assert.deepEqual(
    clientOptions.documentSelector.map(({ language }) => language),
    contributions.languages.map((language: { id: string }) => language.id),
  );
  const jsonFormatter = "vscode.json-language-features";
  assert.ok(manifest.extensionDependencies?.includes(jsonFormatter));

  for (const [id, extension, icon] of [
    [LANGUAGE_IDS.witness, ".wit", "./icons/wit.svg"],
    [LANGUAGE_IDS.arguments, ".args", "./icons/args.svg"],
  ] as const) {
    const language = contributions.languages.find(
      (contribution: { id: string }) => contribution.id === id,
    );
    assert.deepEqual(language?.extensions, [extension]);
    assert.deepEqual(language?.icon, { dark: icon, light: icon });
    assert.ok(
      contributions.jsonLanguageParticipants?.some(
        (participant: { languageId: string }) => participant.languageId === id,
      ),
      `Missing JSON participation for ${id}`,
    );
    assert.equal(
      contributions.configurationDefaults?.[`[${id}]`]?.[
        "editor.defaultFormatter"
      ],
      jsonFormatter,
    );
  }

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
