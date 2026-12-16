import * as cp from "node:child_process";
import * as fs from "node:fs";
import * as path from "node:path";
import {
  CancellationToken,
  commands,
  env,
  Progress,
  ProgressLocation,
  Uri,
  window,
  workspace,
} from "vscode";

import {
  COMMAND_IDS,
  CONFIGURATION_SECTION,
  SERVER_BINARY,
  SETTINGS,
} from "../contracts";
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

const RUST_INSTRUCTIONS = "Rust installation instructions";
const DONT_SHOW_AGAIN = "Don't show again";
const RUST_INSTALL_URL = "https://rust-lang.org/tools/install";
const MINIMUM_SERVER_VERSION = [0, 11, 0];

/** Counts lookups, so a probe result or a click from an older one is ignored. */
let lookups = 0;

/** The server binary, installed first when `install` is set. Warns when it's missing or too old. */
export async function findServer(
  install = false,
  tools = SYSTEM,
): Promise<string | null> {
  const lookup = ++lookups;
  // No prompt after an install: it would cover cargo's error.
  if (install) {
    await installWithCargo(tools);

    return locateServer(tools);
  }

  const server = locateServer(tools);
  if (server) void warnIfOutdated(server, lookup, tools);
  else void warnMissing(lookup, tools);

  return server;
}

/** The configured path if set, otherwise the one on the system. */
function locateServer(tools: InstallTools): string | null {
  const configured = workspace
    .getConfiguration(CONFIGURATION_SECTION)
    .get<string>(SETTINGS.serverPath.key, SETTINGS.serverPath.default)
    .trim();
  if (!configured) return tools.find(SERVER_BINARY);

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
  lookup: number,
  tools: InstallTools,
): Promise<void> {
  if (!(await isOutdated(server, tools)) || lookup !== lookups) return;

  const minimum = MINIMUM_SERVER_VERSION.join(".");
  await offerInstall(
    `${server} is older than ${minimum}, so some features won't work.`,
    "Update",
    lookup,
    tools,
  );
}

async function warnMissing(lookup: number, tools: InstallTools): Promise<void> {
  const config = workspace.getConfiguration(CONFIGURATION_SECTION);
  const suppressed = config.get<boolean>(
    SETTINGS.suppressMissingLspWarning.key,
    SETTINGS.suppressMissingLspWarning.default,
  );
  if (suppressed) return;

  const choice = await offerInstall(
    `${SERVER_BINARY} is not found.`,
    "Install",
    lookup,
    tools,
    DONT_SHOW_AGAIN,
  );
  if (choice === DONT_SHOW_AGAIN) {
    await config.update(SETTINGS.suppressMissingLspWarning.key, true, true);
  }
}

/**
 * Shows `message` with the install command and a `button` that runs it,
 * or a link to install Rust when there's no cargo. Returns the button picked.
 * The `server.path` hint covers what we can't see: a current copy elsewhere.
 */
async function offerInstall(
  message: string,
  button: string,
  lookup: number,
  tools: InstallTools,
  ...more: string[]
): Promise<string | undefined> {
  const cargo = tools.find("cargo");
  const action = cargo ? button : RUST_INSTRUCTIONS;
  const steps = cargo ? "Run" : "Install Cargo, then run";
  const choice = await window.showWarningMessage(
    `${message} ${steps}: cargo install ${SERVER_BINARY}, or set simplicityhl.server.path to a current one.`,
    action,
    ...more,
  );

  if (choice === RUST_INSTRUCTIONS) {
    await env.openExternal(Uri.parse(RUST_INSTALL_URL));
  } else if (choice === button && lookup === lookups) {
    // The restart stops the server first: Windows can't replace a running binary.
    await commands.executeCommand(COMMAND_IDS.installServer);
  }

  return choice;
}

/** Runs `cargo install`, showing why it failed. */
async function installWithCargo(tools: InstallTools): Promise<void> {
  const cargo = tools.find("cargo");
  if (!cargo) {
    void window.showErrorMessage(`Can't install ${SERVER_BINARY}: no cargo.`);

    return;
  }

  try {
    await installServer(cargo, SERVER_BINARY, tools);
  } catch (error) {
    void window.showErrorMessage(
      error instanceof Error ? error.message : String(error),
    );
  }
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

/** `cargo install <command>` behind a cancellable progress notification. */
function installServer(
  cargo: string,
  command: string,
  tools: InstallTools,
): Thenable<void> {
  return window.withProgress(
    {
      location: ProgressLocation.Notification,
      title: `Installing ${command}`,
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
