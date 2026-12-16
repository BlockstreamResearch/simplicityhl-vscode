// Stands in for the `vscode` module, which VS Code supplies at runtime, so tests run with plain Node.
// Loaded with `node -r`: from then on, `require("vscode")` returns this file.
import Module from "node:module";

type Resolve = (request: string, ...rest: unknown[]) => string;
const nodeModule = Module as unknown as { _resolveFilename: Resolve };
const resolve = nodeModule._resolveFilename;

nodeModule._resolveFilename = function (this: unknown, request, ...rest) {
  return request === "vscode"
    ? __filename
    : resolve.call(this, request, ...rest);
};

/** Settings by full key, e.g. "simplicityhl.server.path". */
export const settings = new Map<string, unknown>();

/** Every warning shown. */
export const warnings: string[] = [];

/** The buttons the user picks, in order; none means the warning is closed. */
export const choices: string[] = [];

/** Every command run. */
export const executed: string[] = [];

let cancelListeners: (() => void)[] = [];
let cancelled = false;

export function resetFake(): void {
  settings.clear();
  warnings.length = 0;
  choices.length = 0;
  executed.length = 0;
  cancelListeners = [];
  cancelled = false;
}

/** Press Cancel on the progress notification. */
export function cancelProgress(): void {
  cancelled = true;
  for (const listener of cancelListeners) listener();
}

const disposable = { dispose: () => undefined };
const silently = () => Promise.resolve(undefined);

type Token = {
  isCancellationRequested: boolean;
  onCancellationRequested(listener: () => void): typeof disposable;
};

export class ThemeColor {
  constructor(public readonly id: string) {}
}

export const StatusBarAlignment = { Left: 1 };
export const ProgressLocation = { Notification: 15 };

export const window = {
  showInformationMessage: silently,
  showErrorMessage: silently,
  showWarningMessage: (message: string) => {
    warnings.push(message);
    return Promise.resolve(choices.shift());
  },
  createStatusBarItem: () => ({
    show: () => undefined,
    dispose: () => undefined,
  }),

  withProgress<T>(
    _options: unknown,
    task: (
      progress: { report(value: unknown): void },
      token: Token,
    ) => Promise<T>,
  ): Promise<T> {
    const token: Token = {
      get isCancellationRequested() {
        return cancelled;
      },
      onCancellationRequested(listener) {
        cancelListeners.push(listener);
        return disposable;
      },
    };
    return task({ report: () => undefined }, token);
  },
};

export const workspace = {
  getConfiguration: (section: string) => ({
    get: <T>(key: string, defaultValue: T): T =>
      (settings.get(`${section}.${key}`) as T | undefined) ?? defaultValue,
  }),
  onDidChangeConfiguration: () => disposable,
};

export const commands = {
  executeCommand: (command: string) => {
    executed.push(command);
    return silently();
  },
};
