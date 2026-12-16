import { ExtensionContext, commands, workspace } from "vscode";
import { LanguageClient } from "vscode-languageclient/node";

import {
  COMMAND_IDS,
  CONFIGURATION_SECTION,
  LANGUAGE_CLIENT_ID,
  LANGUAGE_CLIENT_NAME,
  languageClientOptions,
} from "./contracts";
import { LspClient } from "./lsp/client";
import { findServer } from "./lsp/install";

let client: LspClient | undefined;

export function activate(context: ExtensionContext): void {
  // Language server, with its state in the status bar.
  const lspClient = new LspClient(context, {
    findServer,
    createClient: createLanguageClient,
  });
  client = lspClient;
  void lspClient.start();

  context.subscriptions.push(
    commands.registerCommand(COMMAND_IDS.restartServer, () =>
      lspClient.restart(),
    ),
    commands.registerCommand(COMMAND_IDS.installServer, () =>
      lspClient.restart(true),
    ),
  );
}

export async function deactivate(): Promise<void> {
  const activeClient = client;
  client = undefined;
  await activeClient?.shutdown();
}

/** A language client that runs the server binary at `serverPath` over stdio. */
function createLanguageClient(serverPath: string): LanguageClient {
  const settings = () =>
    workspace.getConfiguration().get(CONFIGURATION_SECTION);

  return new LanguageClient(
    LANGUAGE_CLIENT_ID,
    LANGUAGE_CLIENT_NAME,
    { command: serverPath },
    languageClientOptions(settings),
  );
}
