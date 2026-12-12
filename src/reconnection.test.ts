import { test } from "node:test";
import { strict as assert } from "node:assert";
import { createServer } from "node:http";
import { Client } from "@colyseus/sdk";
import { joinOrReconnect } from "./reconnection";

test("a temporary reconnect failure does not start a new session", async () => {
  const requests: string[] = [];
  const server = createServer((request, response) => {
    requests.push(request.url!);
    response.writeHead(503, { "content-type": "application/json" });
    response.end(JSON.stringify({ code: 523, error: "temporarily unavailable" }));
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  try {
    const address = server.address();
    assert.ok(address && typeof address !== "string");
    const client = new Client(`http://127.0.0.1:${address.port}`);
    await assert.rejects(joinOrReconnect(client, "room:token"));
    assert.deepEqual(requests, ["/matchmake/reconnect/room"]);
  } finally {
    await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  }
});
