import type { ExperimentalFeatures, TaskCommand } from "../contracts";

export interface CompileOptions {
  debug?: boolean;
  witnessFile?: string;
  json?: boolean;
}

/** The arguments for `simc`: the file, a `-Z` flag per experimental feature, then the options. */
export function compilerArguments(
  file: string,
  features: ExperimentalFeatures,
  options: CompileOptions = {},
): string[] {
  const args = [file];
  if (features.imports) args.push("-Z", "imports");
  if (features.enums) args.push("-Z", "enums");
  if (features.rawHash) args.push("-Z", "raw_hash");

  if (options.witnessFile) args.push("-w", options.witnessFile);
  if (options.debug) args.push("--debug");
  if (options.json) args.push("--json");

  return args;
}

export function taskCompilerArguments(
  command: TaskCommand,
  file: string,
  witnessFile: string | undefined,
  features: ExperimentalFeatures,
): string[] {
  switch (command) {
    case "compile":
      return compilerArguments(file, features);
    case "compile-debug":
      return compilerArguments(file, features, { debug: true });
    case "compile-with-witness":
      // VS Code fills in the active file with `.simf` replaced by `.wit`
      return compilerArguments(file, features, {
        witnessFile: witnessFile || "${file/.simf/.wit/}",
      });
  }
}
