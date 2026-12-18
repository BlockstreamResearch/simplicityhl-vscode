export const CONFIGURATION_SECTION = "simplicityhl";
export const LANGUAGE_CLIENT_ID = "simplicityhlLspClient";
export const LANGUAGE_CLIENT_NAME = "SimplicityHL LSP";
export const SERVER_BINARY = "simplicityhl-lsp";

export const LANGUAGE_IDS = {
  source: "simplicityhl",
  witness: "simplicityhl-witness",
  arguments: "simplicityhl-arguments",
} as const;

/** Languages contributed for highlighting only; the LSP can't parse them yet. */
export const EDITOR_ONLY_LANGUAGE_IDS = ["simplicity"] as const;

export const COMMAND_IDS = {
  restartServer: "simplicityhl.restartServer",
  /** Not contributed in package.json: only the Install and Update buttons run it. */
  installServer: "simplicityhl.installServer",
} as const;

export const SETTINGS = {
  suppressMissingLspWarning: {
    key: "suppressMissingLspWarning",
    default: false,
  },
  serverPath: {
    key: "server.path",
    default: "",
  },
} as const;

export function languageClientOptions(settings: () => unknown) {
  return {
    documentSelector: [
      { scheme: "file", language: LANGUAGE_IDS.source },
      { scheme: "file", language: LANGUAGE_IDS.witness },
      { scheme: "file", language: LANGUAGE_IDS.arguments },
    ],
    // Read on every start, also the client's own restarts, before didChangeConfiguration
    initializationOptions: () => ({ simplicityhl: settings() }),
    synchronize: {
      configurationSection: CONFIGURATION_SECTION,
    },
  };
}
