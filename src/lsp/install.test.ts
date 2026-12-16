import * as assert from "node:assert/strict";
import type * as cp from "node:child_process";
import { EventEmitter } from "node:events";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { beforeEach, test } from "node:test";

import {
  cancelProgress,
  choices,
  executed,
  resetFake,
  settings,
  warnings,
} from "../test/vscode";
import { findServer } from "./install";

beforeEach(resetFake);

const settle = () => new Promise((resolve) => setImmediate(resolve));

/** A child process the test drives by hand, by emitting its events. */
class FakeChild extends EventEmitter {
  stdout = new EventEmitter();
  stderr = new EventEmitter();

  /** What a real child process does when its abort signal fires. */
  abort(): void {
    this.emit("error", new Error("The operation was aborted"));
    this.emit("close", null);
  }
}

/** Tools where `installed` lists the programs on the system; `cargo install` is recorded, never run. */
function tools(installed: Record<string, string>) {
  const spawns: { command: string; args: string[] }[] = [];
  let child: FakeChild | undefined;

  function spawn(command: string, args: string[], options: cp.SpawnOptions) {
    spawns.push({ command, args });

    const current = new FakeChild();
    options.signal?.addEventListener("abort", () => current.abort());
    child = current;

    return current as unknown as cp.ChildProcess;
  }

  return {
    find: (command: string) => installed[command] ?? null,
    spawn,
    spawns,
    child: () => child!,
  };
}

void test("findServer: Install restarts the server to run cargo install, then doesn't prompt", async () => {
  choices.push("Install");
  const t = tools({ cargo: "/bin/cargo" });
  await findServer(false, t);
  await settle();

  const restarted = findServer(true, t);
  await settle();
  t.child().emit("close", 0);
  await restarted;

  assert.deepEqual(executed, ["simplicityhl.installServer"]);
  assert.deepEqual(t.spawns, [
    {
      command: "/bin/cargo",
      args: ["install", "--color", "never", "simplicityhl-lsp"],
    },
  ]);

  // The fake cargo installs nothing, yet Install isn't offered again.
  assert.equal(warnings.length, 1);
});

void test("findServer: Cancel stops cargo install", async () => {
  const t = tools({ cargo: "/bin/cargo" });
  const result = findServer(true, t);
  await settle();
  cancelProgress();

  assert.equal(await result, null);
});

void test("findServer: a configured path that exists is used, without cargo", async () => {
  const dir = await fs.promises.mkdtemp(
    path.join(os.tmpdir(), "simplicityhl-server-"),
  );
  try {
    const binary = path.join(dir, "simplicityhl-lsp");
    await fs.promises.writeFile(binary, "");
    settings.set("simplicityhl.server.path", binary);
    const t = tools({ cargo: "/bin/cargo" });

    assert.equal(await findServer(false, t), binary);
    assert.deepEqual(t.spawns, [{ command: binary, args: ["--version"] }]);
  } finally {
    await fs.promises.rm(dir, { recursive: true, force: true });
  }
});

void test("findServer: a configured path that doesn't exist is an error, not a fallback", async () => {
  settings.set("simplicityhl.server.path", "/no/such/server");
  await assert.rejects(
    findServer(false, tools({ "simplicityhl-lsp": "/bin/lsp" })),
  );
});

void test("findServer: warns only when the server is older than 0.11.0", async () => {
  const warnsFor = {
    "": true, // 0.10.0 and older print no version
    "simplicityhl-lsp 0.10.0\n": true,
    "simplicityhl-lsp 0.11.0 (abc123 2026-12-14)\n": false,
    "simplicityhl-lsp 1.2.0\n": false,
  };

  for (const [output, warns] of Object.entries(warnsFor)) {
    resetFake();
    const t = tools({ "simplicityhl-lsp": "/bin/lsp" });

    await findServer(false, t);
    t.child().stdout.emit("data", Buffer.from(output));
    t.child().emit("close", 0);
    await settle();

    assert.equal(warnings.length === 1, warns, output);
  }
});

void test("findServer: a version from an older lookup is ignored", async () => {
  const t = tools({ "simplicityhl-lsp": "/bin/lsp" });
  await findServer(false, t);
  const old = t.child();
  await findServer(false, t);

  old.emit("close", 0); // no version, so outdated
  await settle();

  assert.equal(warnings.length, 0);
});
