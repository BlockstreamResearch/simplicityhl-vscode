import * as path from "node:path";
import * as vscode from "vscode";

import type { CompileResult, SimplicityHLCompiler } from "./index";
import type { CompileOptions } from "./args";
import {
  COMMAND_IDS,
  CONFIGURATION_SECTION,
  LANGUAGE_IDS,
  SETTINGS,
} from "../contracts";

type Compiler = () => SimplicityHLCompiler;

const COPY_PROGRAM = "Copy Program";
const COPY_WITNESS = "Copy Witness";

export function registerCompileCommands(
  context: vscode.ExtensionContext,
  compiler: Compiler,
): void {
  context.subscriptions.push(
    vscode.commands.registerCommand(COMMAND_IDS.compileFile, () =>
      compileFile(compiler),
    ),
    vscode.commands.registerCommand(COMMAND_IDS.compileFileDebug, () =>
      compileDebug(compiler),
    ),
    vscode.commands.registerCommand(COMMAND_IDS.compileWithWitness, () =>
      compileWithWitness(compiler),
    ),
    vscode.commands.registerCommand(COMMAND_IDS.compileJson, () =>
      compileJson(compiler),
    ),
  );
}

async function compileFile(compiler: Compiler): Promise<void> {
  const result = await compileActiveDocument(compiler);
  if (!result) return;
  if (!result.success) return showCompilationFailed();

  await offerToCopy("SimplicityHL compiled successfully!", result, [
    COPY_PROGRAM,
  ]);
}

async function compileDebug(compiler: Compiler): Promise<void> {
  const result = await compileActiveDocument(compiler, { debug: true });
  if (!result) return;
  if (!result.success) return showCompilationFailed();

  void vscode.window.showInformationMessage("Compiled with debug symbols!");
}

async function compileWithWitness(compiler: Compiler): Promise<void> {
  const document = await activeSimfDocument();
  if (!document) return;

  const witnessFile = await chooseWitnessFile(document.uri.fsPath);
  if (!witnessFile) {
    void vscode.window.showWarningMessage("No witness file selected");
    return;
  }

  const result = await compiler().compileFile(document.uri.fsPath, {
    witnessFile,
  });
  if (!result.success) return showCompilationFailed();

  await offerToCopy("Program satisfied with witness!", result, [
    COPY_PROGRAM,
    COPY_WITNESS,
  ]);
}

/** Compiles and shows `{ program, witness }` in a new, unsaved JSON document. */
async function compileJson(compiler: Compiler): Promise<void> {
  const result = await compileActiveDocument(compiler, { json: true });
  if (!result) return;
  if (!result.success || !result.program) return showCompilationFailed();

  const content = JSON.stringify(
    { program: result.program, witness: result.witness ?? null },
    null,
    2,
  );
  const document = await vscode.workspace.openTextDocument({
    content,
    language: "json",
  });
  await vscode.window.showTextDocument(document);
}

async function compileActiveDocument(
  compiler: Compiler,
  options: CompileOptions = {},
): Promise<CompileResult | undefined> {
  const document = await activeSimfDocument();
  return document && compiler().compileFile(document.uri.fsPath, options);
}

/**
 * The .simf file in the active editor, saved first if auto-save is on.
 * Undefined, after a warning, when there is none or it can't be saved.
 */
async function activeSimfDocument(): Promise<vscode.TextDocument | undefined> {
  const document = vscode.window.activeTextEditor?.document;
  if (!document) {
    void vscode.window.showWarningMessage("No active file to compile");
    return undefined;
  }

  if (document.languageId !== LANGUAGE_IDS.source) {
    void vscode.window.showWarningMessage(
      "Current file is not a SimplicityHL file (.simf)",
    );
    return undefined;
  }

  const autoSave = vscode.workspace
    .getConfiguration(CONFIGURATION_SECTION)
    .get<boolean>(
      SETTINGS.autoSaveBeforeCompile.key,
      SETTINGS.autoSaveBeforeCompile.default,
    );

  if (autoSave && document.isDirty && !(await document.save())) {
    void vscode.window.showWarningMessage(
      "SimplicityHL compilation canceled because the file could not be saved.",
    );

    return undefined;
  }

  return document;
}

/** The .wit file next to the program if there is one; otherwise one the user picks. */
async function chooseWitnessFile(
  simfPath: string,
): Promise<string | undefined> {
  const besideProgram = simfPath.replace(/\.simf$/, ".wit");
  try {
    await vscode.workspace.fs.stat(vscode.Uri.file(besideProgram));
    return besideProgram;
  } catch {
    const selected = await vscode.window.showOpenDialog({
      canSelectFiles: true,
      canSelectFolders: false,
      canSelectMany: false,
      filters: { "Witness Files": ["wit", "json"] },
      defaultUri: vscode.Uri.file(path.dirname(simfPath)),
      title: "Select Witness File",
    });
    return selected?.[0]?.fsPath;
  }
}

/** Shows `message` with copy buttons, and copies what the user picks. */
async function offerToCopy(
  message: string,
  result: CompileResult,
  buttons: string[],
): Promise<void> {
  const action = await vscode.window.showInformationMessage(
    message,
    ...buttons,
    "Dismiss",
  );

  if (action === COPY_PROGRAM) await copy("Program", result.program);
  if (action === COPY_WITNESS) await copy("Witness", result.witness);
}

async function copy(what: string, value: string | undefined): Promise<void> {
  if (!value) return;

  await vscode.env.clipboard.writeText(value);
  void vscode.window.showInformationMessage(`${what} copied to clipboard`);
}

function showCompilationFailed(): void {
  void vscode.window.showErrorMessage(
    "Compilation failed. See the SimplicityHL Compiler output for details.",
  );
}
