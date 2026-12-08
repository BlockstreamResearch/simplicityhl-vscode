import * as cp from "node:child_process";
import * as path from "node:path";
import * as vscode from "vscode";

import { CONFIGURATION_SECTION, SETTINGS } from "../contracts";
import { findExecutable } from "../find_executable";
import { getExperimentalFeatures } from "../settings";
import { compilerArguments, type CompileOptions } from "./args";
import { parseCompilerOutput } from "./output";

export interface CompileResult {
  success: boolean;
  /** The compiled program, base64. */
  program?: string;
  /** The witness, base64, when one was given. */
  witness?: string;
}

/** How a simc run ended */
type Exit = { code: number | null } | { error: Error };

/** Runs simc on a file, showing everything in the "SimplicityHL Compiler" output panel. */
export class SimplicityHLCompiler {
  private readonly output = vscode.window.createOutputChannel(
    "SimplicityHL Compiler",
  );
  private readonly running = new Set<cp.ChildProcess>();
  private disposed = false;

  async compileFile(
    filePath: string,
    options: CompileOptions = {},
  ): Promise<CompileResult> {
    this.output.clear();
    this.output.show(true);

    let simcPath: string;
    try {
      simcPath = getSimcPath();
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.output.appendLine(`Unable to prepare compilation: ${message}`);
      return { success: false };
    }

    const args = compilerArguments(
      filePath,
      getExperimentalFeatures(),
      options,
    );
    this.output.appendLine(`Compiling: ${filePath}`);
    this.output.appendLine(
      `Command: ${[simcPath, ...args].map(shellDisplay).join(" ")}`,
    );
    this.output.appendLine("");

    const { exit, stdout } = await this.run(
      simcPath,
      args,
      path.dirname(filePath),
    );

    // During shutdown the panel is gone: report nothing.
    if (this.disposed) return { success: false };
    if ("error" in exit) {
      this.output.appendLine(
        `\nFailed to start compiler: ${exit.error.message}`,
      );
      return { success: false };
    }

    if (exit.code !== 0) {
      this.output.appendLine(
        `\nCompilation failed with exit code ${exit.code}`,
      );
      return { success: false };
    }

    this.output.appendLine("\nCompilation successful!");
    const { program, witness } = parseCompilerOutput(
      stdout,
      Boolean(options.json),
    );

    return { success: true, program, witness };
  }

  /** Kills any simc still running and closes the output panel. */
  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;

    for (const child of this.running) {
      if (child.exitCode === null && child.signalCode === null) child.kill();
    }

    this.output.dispose();
  }

  /** Runs simc to the end, streaming its output to the panel. */
  private async run(simcPath: string, args: string[], cwd: string) {
    const child = cp.spawn(simcPath, args, { cwd, shell: false });
    this.running.add(child);
    child.on("close", () => this.running.delete(child));

    let stdout = "";
    child.stdout?.on("data", (data: Buffer) => {
      stdout += data.toString();
      this.echo(data);
    });
    child.stderr?.on("data", (data: Buffer) => this.echo(data));

    const exit = await new Promise<Exit>((resolve) => {
      child.on("error", (error) => resolve({ error }));
      child.on("close", (code) => resolve({ code }));
    });

    return { exit, stdout };
  }

  private echo(data: Buffer): void {
    if (!this.disposed) this.output.append(data.toString());
  }
}

export function getSimcPath(): string {
  const configured = vscode.workspace
    .getConfiguration(CONFIGURATION_SECTION)
    .get<string>(SETTINGS.compilerPath.key, SETTINGS.compilerPath.default)
    .trim();
  if (configured) return path.resolve(configured);

  const found = findExecutable("simc");
  if (found) return found;

  throw new Error(
    "simc compiler not found. See https://github.com/BlockstreamResearch/SimplicityHL#installation " +
      `or set ${CONFIGURATION_SECTION}.${SETTINGS.compilerPath.key} in settings.`,
  );
}

/** An argument as we'd type it in a shell. */
function shellDisplay(argument: string): string {
  return /[\s"']/u.test(argument) ? JSON.stringify(argument) : argument;
}
