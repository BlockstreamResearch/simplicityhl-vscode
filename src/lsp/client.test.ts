import * as assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import type { ExtensionContext } from "vscode";
import type { LanguageClient } from "vscode-languageclient/node";

import { resetFake } from "../test/vscode";
import { LspClient } from "./client";

beforeEach(resetFake);

/** A promise the test resolves by hand, to hold an operation mid-way. */
function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((res) => (resolve = res));
  return { promise, resolve };
}

/** Let every pending promise callback run. */
const settle = () => new Promise((resolve) => setImmediate(resolve));

class FakeClient {
  starts = 0;
  stops = 0;

  constructor(private readonly startResult: Promise<void>) {}

  start() {
    this.starts++;
    return this.startResult;
  }

  stop() {
    this.stops++;
    return Promise.resolve();
  }
}

/** An LspClient whose server lookups and client starts follow the given scripts, one entry per call. */
function setup(
  lookups: Promise<string | null>[] = [],
  clientStarts: Promise<void>[] = [],
) {
  const clients: FakeClient[] = [];
  let lookupCount = 0;

  const lsp = new LspClient(
    { subscriptions: [] } as unknown as ExtensionContext,
    {
      findServer: () =>
        lookups[lookupCount++] ?? Promise.resolve("/bin/server"),

      createClient: () => {
        const client = new FakeClient(
          clientStarts[clients.length] ?? Promise.resolve(),
        );

        clients.push(client);
        return client as unknown as LanguageClient;
      },
    },
  );

  return { lsp, clients, lookups: () => lookupCount };
}

void test("restart stops the running server before starting a new one", async () => {
  const { lsp, clients } = setup();
  await lsp.start();
  await lsp.restart();

  assert.equal(clients.length, 2);
  assert.equal(clients[0].stops, 1);
  assert.equal(clients[1].starts, 1);
});

void test("restart during a slow server lookup abandons the old start", async () => {
  const slow = deferred<string | null>();
  const { lsp, clients, lookups } = setup([slow.promise]);
  const started = lsp.start();
  await settle(); // the start is now waiting on the lookup

  const restarted = lsp.restart();
  slow.resolve("/bin/old");
  await Promise.all([started, restarted]);

  assert.equal(lookups(), 2);
  assert.equal(clients.length, 1, "only the restart creates a client");
});

void test("restart while the server is still starting stops the stale one", async () => {
  const slow = deferred<void>();
  const { lsp, clients } = setup([], [slow.promise]);
  const started = lsp.start();
  await settle(); // the first client is now starting

  const restarted = lsp.restart();
  slow.resolve();
  await Promise.all([started, restarted]);

  assert.equal(clients.length, 2);
  assert.equal(clients[0].stops, 1);
  assert.equal(clients[1].starts, 1);
});

void test("shutdown during a slow server lookup prevents the start", async () => {
  const slow = deferred<string | null>();
  const { lsp, clients, lookups } = setup([slow.promise]);
  const started = lsp.start();
  await settle(); // the start is now waiting on the lookup

  const stopped = lsp.shutdown();
  slow.resolve("/bin/server");
  await Promise.all([started, stopped]);

  assert.equal(lookups(), 1);
  assert.equal(clients.length, 0);
});

void test("shutdown stops the server", async () => {
  const { lsp, clients } = setup();
  await lsp.start();
  await lsp.shutdown();

  assert.equal(clients[0].stops, 1);
});
