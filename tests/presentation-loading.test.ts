import test from "node:test";
import assert from "node:assert/strict";
import { AudiencePoll, themePoll } from "../lib/audience-poll.ts";
import { audienceProtocol } from "../shared/audience-protocol.ts";
import { parseApiResponse } from "../shared/api.ts";
import { fixture } from "./fixture.ts";

const path = "Lectures/Test/Presentations/Preparation.md";
const library = {
  status: "Fixture",
  list: async () => [{ path, label: "Preparation" }],
  read: async () => ({
    sections: [
      {
        heading: "Presentation",
        body:
          "```json\n" +
          JSON.stringify({
            version: 1,
            title: "Preparation",
            start: "title",
            steps: [
              { id: "title", type: "title", title: "Opening", next: "blocked" },
              ...["blocked", "healthy"].map((id) => ({
                id,
                type: "poll",
                title: id,
                room: id,
                poll: themePoll(),
                ...(id === "blocked" ? { next: "healthy" } : {}),
              })),
            ],
          }) +
          "\n```",
      },
    ],
  }),
  close: async () => {},
};

for (const failure of [
  "conflict",
  "server-error",
  "unavailable",
  "incompatible",
] as const) {
  test(`presentation remains accessible when audience preparation fails: ${failure}`, async () => {
    const requests: string[] = [];
    let rejectPreparation = true;
    const statuses = new Map<string, string>();
    const poll = new AudiencePoll({
      origin: "https://audience.invalid",
      token: "fixture",
      fetcher: async (url) => {
        const endpoint = new URL(url).pathname;
        requests.push(endpoint);
        if (endpoint === "/api/capabilities") {
          if (failure === "unavailable") throw new Error("Offline");
          return Response.json(
            failure === "incompatible" ? {} : audienceProtocol,
          );
        }
        if (
          endpoint === "/presenter/rooms/blocked/prepare" &&
          rejectPreparation
        )
          return new Response(null, {
            status: failure === "conflict" ? 409 : 503,
          });
        if (endpoint.endsWith("/prepare"))
          return new Response(null, { status: 204 });
        if (
          endpoint === "/presenter/stage" ||
          endpoint === "/presenter/reset-lecture"
        )
          return new Response(null, { status: 204 });
        const room = endpoint.split("/")[3]!;
        if (endpoint.endsWith("/open-session")) statuses.set(room, "open");
        if (endpoint.endsWith("/lock")) statuses.set(room, "locked");
        return Response.json({
          status: statuses.get(room) || "locked",
          revision: 1,
          totalVotes: 0,
          choices: themePoll().options.map((option) => ({
            ...option,
            votes: 0,
          })),
        });
      },
    });
    const { stop, address } = await fixture({ library, poll });
    const request = async (operation: string, body: object = {}) =>
      fetch(address.origin + "/api/presentation/" + operation, {
        method: "POST",
        headers: {
          origin: address.origin,
          authorization: "Bearer " + address.deskToken,
          "content-type": "application/json",
        },
        body: JSON.stringify(body),
      });
    const call = async (operation: string, body: object = {}) => {
      const response = await request(operation, body);
      const value: unknown = await response.json();
      assert.equal(response.status, 200, JSON.stringify(value));
      return parseApiResponse("desk", value);
    };
    try {
      const loaded = await call("load", { path });
      assert.equal(loaded.presentation?.title, "Preparation");
      assert.equal(loaded.live, false);
      assert.equal(loaded.projection.title, "Waiting for the lecturer");
      assert.ok(!requests.includes("/presenter/reset-lecture"));
      assert.ok(
        !requests.some((endpoint) => /\/(open-session|lock)$/.test(endpoint)),
      );
      if (failure === "unavailable" || failure === "incompatible") {
        assert.match(
          loaded.audienceSync.readiness || "",
          /unavailable or incompatible/,
        );
        assert.ok(!requests.some((endpoint) => endpoint.endsWith("/prepare")));
        const selected = await call("next");
        assert.equal(selected.presentation?.current, "blocked");
        const rejected = await request("live", { live: true });
        assert.equal(rejected.status, 400);
        assert.ok(!requests.includes("/presenter/reset-lecture"));
        return;
      }
      assert.match(loaded.audienceSync.readiness || "", /1 polls prepared/);
      assert.match(loaded.audienceSync.readiness || "", /Presentation loaded/);
      assert.ok(requests.includes("/presenter/rooms/healthy/prepare"));

      await call("live", { live: true });
      const blocked = await call("next");
      assert.equal(blocked.live, true);
      assert.equal(blocked.presentation?.current, "blocked");
      assert.match(
        blocked.graphPoll?.error || "",
        /Poll blocked|prepare poll blocked/,
      );
      assert.equal(blocked.graphPoll?.snapshot, null);
      assert.ok(!requests.includes("/presenter/rooms/blocked/open-session"));
      for (const operation of ["poll-open", "poll-close", "poll-refresh"]) {
        const rejected = await request(operation);
        assert.equal(rejected.status, 400);
        assert.match(await rejected.text(), /blocked/);
      }
      assert.ok(!requests.includes("/presenter/rooms/blocked/lock"));

      const continued = await call("next");
      assert.equal(continued.presentation?.current, "healthy");
      assert.equal(continued.graphPoll?.snapshot?.status, "open");
      await call("previous");
      rejectPreparation = false;
      const recovered = await call("poll-open");
      assert.equal(recovered.graphPoll?.error, "");
      assert.equal(recovered.graphPoll?.snapshot?.status, "open");
    } finally {
      await stop();
    }
  });
}
