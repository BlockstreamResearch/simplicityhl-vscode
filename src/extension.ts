import { ExtensionContext, commands } from "vscode";
import { LanguageClient } from "vscode-languageclient/node";

import { registerCompileCommands } from "./compiler/commands";
import { SimplicityHLCompiler } from "./compiler";
import {
  COMMAND_IDS,
  LANGUAGE_CLIENT_ID,
  LANGUAGE_CLIENT_NAME,
  languageClientOptions,
} from "./contracts";
import { LspClient } from "./lsp/client";
import { findServer } from "./lsp/install";
import { getExperimentalFeatures } from "./settings";
import { registerTaskProvider } from "./compiler/tasks";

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
  );

  // Compile commands (Cmd+Shift+B, etc.); the compiler is created on first use.
  let compiler: SimplicityHLCompiler | undefined;
  registerCompileCommands(context, () => {
    if (!compiler) {
      compiler = new SimplicityHLCompiler();
      context.subscriptions.push(compiler);
    }

    return compiler;
  });

  registerTaskProvider(context); // Tasks: Run Task
}

export async function deactivate(): Promise<void> {
  const activeClient = client;
  client = undefined;
  await activeClient?.shutdown();
}

/** A language client that runs the server binary at `serverPath` over stdio. */
function createLanguageClient(serverPath: string): LanguageClient {
  return new LanguageClient(
    LANGUAGE_CLIENT_ID,
    LANGUAGE_CLIENT_NAME,
    { command: serverPath },
    languageClientOptions(getExperimentalFeatures()),
  );
}
