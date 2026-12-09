import * as vscode from "vscode";

import {
  CONFIGURATION_SECTION,
  SETTINGS,
  type ExperimentalFeatures,
} from "./contracts";

export function getExperimentalFeatures(): ExperimentalFeatures {
  const config = vscode.workspace.getConfiguration(CONFIGURATION_SECTION);
  const get = (setting: { key: string; default: boolean }) =>
    config.get<boolean>(setting.key, setting.default);

  return {
    imports: get(SETTINGS.imports),
    enums: get(SETTINGS.enums),
    rawHash: get(SETTINGS.rawHash),
  };
}
