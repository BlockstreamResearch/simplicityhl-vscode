export const CONFIGURATION_SECTION = "simplicityhl";
export const LANGUAGE_CLIENT_ID = "simplicityhlLspClient";
export const LANGUAGE_CLIENT_NAME = "SimplicityHL LSP";
export const SERVER_BINARY = "simplicityhl-lsp";

export const LANGUAGE_IDS = {
  source: "simplicityhl",
  witness: "simplicityhl-witness",
} as const;

/** Languages contributed for highlighting only; the LSP can't parse them yet. */
export const EDITOR_ONLY_LANGUAGE_IDS = ["simplicity"] as const;

export const COMMAND_IDS = {
  restartServer: "simplicityhl.restartServer",
} as const;

export const SETTINGS = {
  suppressMissingLspWarning: {
    key: "suppressMissingLspWarning",
    default: false,
  },
  disableAutoupdate: {
    key: "disableAutoupdate",
    default: false,
  },
  serverPath: {
    key: "server.path",
    default: "",
  },
  imports: {
    key: "experimentalFeatures.imports",
    default: false,
  },
  enums: {
    key: "experimentalFeatures.enums",
    default: false,
  },
  rawHash: {
    key: "experimentalFeatures.rawHash",
    default: false,
  },
} as const;

export interface ExperimentalFeatures {
  imports: boolean;
  enums: boolean;
  rawHash: boolean;
}

export function languageClientOptions(features: ExperimentalFeatures) {
  return {
    documentSelector: [
      { scheme: "file", language: LANGUAGE_IDS.source },
      { scheme: "file", language: LANGUAGE_IDS.witness },
    ],
    initializationOptions: {
      simplicityhl: {
        experimentalFeatures: features,
      },
    },
    synchronize: {
      configurationSection: CONFIGURATION_SECTION,
    },
  };
}
