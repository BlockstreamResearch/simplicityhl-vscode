import { ExtensionContext, window, workspace } from "vscode";
import type { LanguageClient } from "vscode-languageclient/node";

import { CONFIGURATION_SECTION, SETTINGS } from "../contracts";
import { StatusBar } from "./status";

const SERVER_PATH_SETTING = `${CONFIGURATION_SECTION}.${SETTINGS.serverPath.key}`;

/** How LspClient reaches the outside world; tests pass fakes. */
export interface LspClientDeps {
  /** The server binary to run, installed first if `install`, or null if none. Throws if the configured path is wrong. */
  findServer(install: boolean): Promise<string | null>;
  createClient(serverPath: string): LanguageClient;
}

/** Starts, stops and restarts the language server, and shows its state in the status bar. */
export class LspClient {
  private client: LanguageClient | undefined;
  private queue: Promise<void> = Promise.resolve();
  private generation = 0;
  private readonly statusBar = new StatusBar();

  constructor(
    context: ExtensionContext,
    private readonly deps: LspClientDeps,
  ) {
    context.subscriptions.push(
      workspace.onDidChangeConfiguration((event) => {
        if (event.affectsConfiguration(SERVER_PATH_SETTING))
          void this.restart();
      }),
    );
  }

  start(): Promise<void> {
    return this.enqueue((generation) => this.startNow(generation));
  }

  /** With `install`, the server is installed before it starts again. */
  restart(install = false): Promise<void> {
    return this.enqueue((generation) => this.restartNow(generation, install));
  }

  async shutdown(): Promise<void> {
    try {
      await this.enqueue(() => this.stopNow());
    } finally {
      this.statusBar.dispose();
    }
  }

  private enqueue(
    operation: (generation: number) => Promise<void>,
  ): Promise<void> {
    const generation = ++this.generation;
    const result = this.queue.then(() => operation(generation));
    this.queue = result.catch(() => undefined);

    return result;
  }

  private isStale(generation: number): boolean {
    return generation !== this.generation;
  }

  private async startNow(generation: number, install = false): Promise<void> {
    if (this.isStale(generation) || this.client) return;
    this.statusBar.update("starting");
    this.statusBar.show();

    const serverPath = await this.serverToLaunch(generation, install);
    if (serverPath) await this.launch(serverPath, generation);
  }

  /** The server binary, or null if there is none or a newer call took over. */
  private async serverToLaunch(
    generation: number,
    install: boolean,
  ): Promise<string | null> {
    let serverPath: string | null;
    try {
      serverPath = await this.deps.findServer(install);
    } catch (error) {
      this.statusBar.update("error");

      void window.showErrorMessage(
        error instanceof Error ? error.message : String(error),
      );

      return null;
    }

    if (this.isStale(generation)) return null;
    if (!serverPath) this.statusBar.update("disconnected");

    return serverPath;
  }

  private async launch(serverPath: string, generation: number): Promise<void> {
    const client = this.deps.createClient(serverPath);
    this.client = client;

    try {
      await client.start();
      if (this.isStale(generation)) {
        await this.stopNow();
        return;
      }
    } catch (error) {
      this.client = undefined;
      if (this.isStale(generation)) return;

      this.statusBar.update("error");
      void window.showErrorMessage(
        `Failed to start SimplicityHL Language Server: ${error}`,
      );

      return;
    }

    this.statusBar.update("connected");
    void window.showInformationMessage(
      "SimplicityHL Language Server activated!",
    );
  }

  private async stopNow(): Promise<void> {
    const client = this.client;
    if (!client) return;

    try {
      await client.stop();
    } finally {
      if (this.client === client) this.client = undefined;
      this.statusBar.update("disconnected");
    }
  }

  private async restartNow(
    generation: number,
    install: boolean,
  ): Promise<void> {
    if (this.isStale(generation)) return;
    if (!this.client) return this.startNow(generation, install);

    try {
      this.statusBar.update("starting");
      await this.stopNow();

      if (this.isStale(generation)) return;
      await this.startNow(generation, install);
    } catch (error) {
      if (this.isStale(generation)) return;

      this.statusBar.update("error");
      void window.showErrorMessage(`Failed to restart LSP: ${error}`);
    }
  }
}
