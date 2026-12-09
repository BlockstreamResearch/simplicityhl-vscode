import * as assert from "node:assert/strict";
import type * as cp from "node:child_process";
import { EventEmitter } from "node:events";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { beforeEach, test } from "node:test";

import { cancelProgress, resetFake, settings } from "../test/vscode";
import { ensureExecutable, findServer } from "./install";

beforeEach(resetFake);

const settle = () => new Promise((resolve) => setImmediate(resolve));

/** A child process the test drives by hand, by emitting its events. */
class FakeChild extends EventEmitter {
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

void test("ensureExecutable: without cargo, an installed server is used as is", async () => {
  assert.equal(
    await ensureExecutable("srv", tools({ srv: "/bin/srv" })),
    "/bin/srv",
  );
});

void test("ensureExecutable: with autoupdate off, cargo isn't run", async () => {
  settings.set("simplicityhl.disableAutoupdate", true);
  const t = tools({ cargo: "/bin/cargo", srv: "/bin/srv" });

  assert.equal(await ensureExecutable("srv", t), "/bin/srv");
  assert.equal(t.spawns.length, 0);
});

void test("ensureExecutable: with cargo, the server is updated", async () => {
  const t = tools({ cargo: "/bin/cargo", srv: "/bin/srv" });
  const result = ensureExecutable("srv", t);
  await settle();
  t.child().emit("close", 0);

  assert.equal(await result, "/bin/srv");
  assert.deepEqual(t.spawns, [
    { command: "/bin/cargo", args: ["install", "--color", "never", "srv"] },
  ]);
});

void test("ensureExecutable: Cancel stops cargo", async () => {
  const t = tools({ cargo: "/bin/cargo" });
  const result = ensureExecutable("srv", t);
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

    assert.equal(await findServer(t), binary);
    assert.equal(t.spawns.length, 0);
  } finally {
    await fs.promises.rm(dir, { recursive: true, force: true });
  }
});

void test("findServer: a configured path that doesn't exist is an error, not a fallback", async () => {
  settings.set("simplicityhl.server.path", "/no/such/server");
  await assert.rejects(findServer(tools({ "simplicityhl-lsp": "/bin/lsp" })));
});
