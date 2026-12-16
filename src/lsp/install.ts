import * as cp from "node:child_process";
import * as fs from "node:fs";
import * as path from "node:path";
import {
  CancellationToken,
  env,
  Progress,
  ProgressLocation,
  Uri,
  window,
  workspace,
  WorkspaceConfiguration,
} from "vscode";

import { CONFIGURATION_SECTION, SERVER_BINARY, SETTINGS } from "../contracts";
import { findExecutable } from "../find_executable";

/** How this module finds and runs programs; tests pass fakes. */
export interface InstallTools {
  find(command: string): string | null;
  spawn(
    command: string,
    args: string[],
    options: cp.SpawnOptions,
  ): cp.ChildProcess;
}

const SYSTEM: InstallTools = { find: findExecutable, spawn: cp.spawn };

const LEARN_MORE = "Learn more";
const DONT_SHOW_AGAIN = "Don't show again";
const RUST_INSTALL_URL = "https://rust-lang.org/tools/install";
const MINIMUM_SERVER_VERSION = [0, 11, 0];

/** The server binary, with a warning when it's too old. */
export async function findServer(tools = SYSTEM): Promise<string | null> {
  const server = await locateServer(tools);
  if (server) void warnIfOutdated(server, tools);

  return server;
}

/** The configured path if set, otherwise found with cargo. */
async function locateServer(tools: InstallTools): Promise<string | null> {
  const configured = workspace
    .getConfiguration(CONFIGURATION_SECTION)
    .get<string>(SETTINGS.serverPath.key, SETTINGS.serverPath.default)
    .trim();
  if (!configured) return ensureExecutable(SERVER_BINARY, tools);

  const resolved = path.resolve(configured);
  if (!fs.existsSync(resolved)) {
    throw new Error(
      `Configured SimplicityHL language server does not exist: ${configured}`,
    );
  }

  return resolved;
}

async function warnIfOutdated(
  server: string,
  tools: InstallTools,
): Promise<void> {
  if (!(await isOutdated(server, tools))) return;

  const minimum = MINIMUM_SERVER_VERSION.join(".");
  void window.showWarningMessage(
    `${server} is older than ${minimum}, so some features won't work. Run: cargo install ${SERVER_BINARY}, or set simplicityhl.server.path to a current one.`,
  );
}

/** Whether `server --version` is below the minimum. Releases before 0.11.0 print no version. */
function isOutdated(server: string, tools: InstallTools): Promise<boolean> {
  return new Promise((resolve) => {
    // Without stdin, a release that ignores `--version` starts, reads EOF and exits.
    const child = tools.spawn(server, ["--version"], {
      shell: false,
      stdio: ["ignore", "pipe", "ignore"],
      timeout: 5000,
    });

    let stdout = "";
    child.stdout?.on("data", (data: Buffer) => (stdout += data.toString()));

    child.on("error", () => resolve(false)); // can't run: launching it reports that
    child.on("close", (_code, signal) => {
      const version = stdout
        .match(/(\d+)\.(\d+)\.(\d+)/)
        ?.slice(1)
        .map(Number);
      const old = !version || isBelow(version, MINIMUM_SERVER_VERSION);

      resolve(!signal && old); // killed by the timeout: slow to start, not old
    });
  });
}

function isBelow(version: number[], minimum: number[]): boolean {
  const differs = version.findIndex((part, i) => part !== minimum[i]);

  return differs !== -1 && version[differs] < minimum[differs];
}

/**
 * Find `command`, installing or updating it with `cargo install` when cargo is available.
 * Returns null when it can't be found or installed; problems are shown to the user.
 */
export async function ensureExecutable(
  command: string,
  tools = SYSTEM,
): Promise<string | null> {
  const config = workspace.getConfiguration(CONFIGURATION_SECTION);
  const cargo = tools.find("cargo");
  const installed = tools.find(command);

  if (!cargo) {
    if (!installed) await askToInstallCargo(config);
    return installed;
  }

  const autoupdateOff = config.get<boolean>(
    SETTINGS.disableAutoupdate.key,
    SETTINGS.disableAutoupdate.default,
  );
  if (installed && autoupdateOff) return installed;

  try {
    await installServer(
      cargo,
      command,
      installed ? "Updating" : "Installing",
      tools,
    );

    return tools.find(command);
  } catch (error) {
    void window.showErrorMessage(
      error instanceof Error ? error.message : String(error),
    );

    return null;
  }
}

async function askToInstallCargo(
  config: WorkspaceConfiguration,
): Promise<void> {
  const suppressed = config.get<boolean>(
    SETTINGS.suppressMissingLspWarning.key,
    SETTINGS.suppressMissingLspWarning.default,
  );
  if (suppressed) return;

  const choice = await window.showWarningMessage(
    "To use SimplicityHL language server, please install cargo",
    LEARN_MORE,
    DONT_SHOW_AGAIN,
  );

  if (choice === LEARN_MORE) {
    await env.openExternal(Uri.parse(RUST_INSTALL_URL));
  } else if (choice === DONT_SHOW_AGAIN) {
    await config.update(SETTINGS.suppressMissingLspWarning.key, true, true);
  }
}

/** `cargo install <command>` behind a cancellable progress notification. */
function installServer(
  cargo: string,
  command: string,
  action: "Installing" | "Updating",
  tools: InstallTools,
): Thenable<void> {
  return window.withProgress(
    {
      location: ProgressLocation.Notification,
      title: `${action} ${command}`,
      cancellable: true,
    },
    (progress, token) =>
      runCargoInstall(cargo, command, progress, token, tools),
  );
}

async function runCargoInstall(
  cargo: string,
  command: string,
  progress: Progress<{ message?: string }>,
  token: CancellationToken,
  tools: InstallTools,
): Promise<void> {
  const cancellation = new AbortController();
  const onCancel = token.onCancellationRequested(() => cancellation.abort());

  try {
    await new Promise<void>((resolve, reject) => {
      const child = tools.spawn(
        cargo,
        ["install", "--color", "never", command],
        {
          shell: false,
          signal: cancellation.signal,
        },
      );

      // Show cargo's "Compiling <crate>" lines as progress.
      child.stderr?.on("data", (data: Buffer) => {
        for (const line of data.toString().split(/\r?\n/)) {
          const trimmed = line.trim();

          if (trimmed.startsWith("Compiling") && trimmed !== "Compiling") {
            progress.report({ message: trimmed });
          }
        }
      });

      // A promise settles once; whichever of these fires first decides the result.
      child.on("close", (code) => {
        if (cancellation.signal.aborted)
          reject(new Error("Installation canceled"));
        else if (code === 0) resolve();
        else reject(new Error(`Installation failed with exit code ${code}`));
      });

      child.on("error", (error) => {
        if (!cancellation.signal.aborted) {
          reject(new Error(`Failed to start cargo process: ${error.message}`));
        }
      });

      if (token.isCancellationRequested) cancellation.abort();
    });
  } finally {
    onCancel.dispose();
  }
}
