import * as vscode from "vscode";

import { TASK_COMMANDS, TASK_TYPE, type TaskCommand } from "../contracts";
import { getExperimentalFeatures } from "../settings";
import { taskCompilerArguments } from "./args";
import { getSimcPath } from "./index";

/** A SimplicityHL task, as in `taskDefinitions` in package.json. */
interface SimplicityHLTask extends vscode.TaskDefinition {
  command: TaskCommand;
  /** The file to compile; defaults to the active one. */
  file?: string;
  witnessFile?: string;
}

const TASK_NAMES: Record<TaskCommand, string> = {
  compile: "Compile SimplicityHL",
  "compile-debug": "Compile SimplicityHL (Debug)",
  "compile-with-witness": "Compile with Witness",
};

/** Offers the SimplicityHL build tasks in Tasks: Run Task, and runs those from tasks.json. */
export function registerTaskProvider(context: vscode.ExtensionContext): void {
  context.subscriptions.push(
    vscode.tasks.registerTaskProvider(TASK_TYPE, {
      provideTasks() {
        try {
          return TASK_COMMANDS.map((command) =>
            createTask({ type: TASK_TYPE, command }),
          );
        } catch (error) {
          showTaskError(error);
          return [];
        }
      },

      resolveTask(task) {
        if (task.definition.type !== TASK_TYPE) return undefined;
        try {
          return createTask(task.definition as SimplicityHLTask);
        } catch (error) {
          showTaskError(error);
          return undefined;
        }
      },
    }),
  );
}

/** Throws if simc can't be found. */
function createTask(definition: SimplicityHLTask): vscode.Task {
  const args = taskCompilerArguments(
    definition.command,
    definition.file || "${file}", // VS Code fills in the active file when the task runs
    definition.witnessFile,
    getExperimentalFeatures(),
  );

  const task = new vscode.Task(
    definition,
    vscode.TaskScope.Workspace,
    TASK_NAMES[definition.command],
    TASK_TYPE,
    new vscode.ProcessExecution(getSimcPath(), args),
    "$simplicityhl", // the problem matcher in package.json
  );
  task.group = vscode.TaskGroup.Build;

  return task;
}

function showTaskError(error: unknown): void {
  const message = error instanceof Error ? error.message : String(error);
  void vscode.window.showErrorMessage(
    `Unable to prepare SimplicityHL task: ${message}`,
  );
}
