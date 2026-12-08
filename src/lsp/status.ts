import * as vscode from "vscode";

import { COMMAND_IDS } from "../contracts";

export type LspStatus = "starting" | "connected" | "disconnected" | "error";

const LOOKS: Record<
  LspStatus,
  { icon: string; tooltip: string; background?: string }
> = {
  starting: { icon: "sync~spin", tooltip: "SimplicityHL LSP starting..." },
  connected: {
    icon: "check",
    tooltip: "SimplicityHL LSP connected - Click to restart",
  },
  disconnected: {
    icon: "circle-slash",
    tooltip: "SimplicityHL LSP disconnected - Click to restart",
    background: "statusBarItem.warningBackground",
  },
  error: {
    icon: "error",
    tooltip: "SimplicityHL LSP error - Click to restart",
    background: "statusBarItem.errorBackground",
  },
};

/** The status bar item showing the server's state. Clicking it restarts the server. */
export class StatusBar {
  private readonly item = vscode.window.createStatusBarItem(
    vscode.StatusBarAlignment.Left,
    100,
  );

  constructor() {
    this.item.command = COMMAND_IDS.restartServer;
    this.update("disconnected");
  }

  update(status: LspStatus): void {
    const { icon, tooltip, background } = LOOKS[status];
    this.item.text = `$(${icon}) SimplicityHL`;
    this.item.tooltip = tooltip;
    this.item.backgroundColor = background
      ? new vscode.ThemeColor(background)
      : undefined;
  }

  show(): void {
    this.item.show();
  }

  dispose(): void {
    this.item.dispose();
  }
}
