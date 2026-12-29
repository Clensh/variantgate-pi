import { once } from "node:events";
import { createServer } from "node:http";
import { json } from "node:stream/consumers";

export const filename = "variantgate-pi-trial.txt";
export const marker = "Pi wrote this after approval.";
export const note = "Local Pi trial input";
const calls = [
  ["read", { path: "note.txt" }],
  ["write", { content: marker, path: filename }],
];

function reply(response, index) {
  const call = calls[index];
  const delta = call
    ? {
        role: "assistant",
        tool_calls: [
          {
            function: { arguments: JSON.stringify(call[1]), name: call[0] },
            id: `call_${index}`,
            index: 0,
            type: "function",
          },
        ],
      }
    : { content: "Done", role: "assistant" };
  response.writeHead(200, { "Content-Type": "text/event-stream" });
  for (const [part, finish] of [
    [delta, null],
    [{}, call ? "tool_calls" : "stop"],
  ]) {
    const chunk = {
      choices: [{ delta: part, finish_reason: finish, index: 0 }],
      id: `turn_${index}`,
      model: "trial",
      object: "chat.completion.chunk",
    };
    response.write(`data: ${JSON.stringify(chunk)}\n\n`);
  }
  response.end("data: [DONE]\n\n");
}

// Only the fixed calls above can be issued. Keep Pi's tool feedback in memory.
export async function startModel() {
  const results = [];
  const server = createServer(async (req, res) => {
    try {
      const { messages } = await json(req);
      const tools = messages.filter((m) => m.role === "tool");
      if (tools.length) {
        results[tools.length - 1] = JSON.stringify(tools.at(-1).content);
      }
      reply(res, tools.length);
    } catch {
      res.writeHead(400).end();
    }
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const provider = {
    api: "openai-completions",
    apiKey: "local-only",
    baseUrl: `http://127.0.0.1:${server.address().port}/v1`,
    models: [{ id: "trial" }],
  };
  return {
    close: () => server.close(),
    config: { providers: { localtrial: provider } },
    results,
  };
}
