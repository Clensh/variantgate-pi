// VariantGate: a person approves each command, file change, web fetch and
// MCP tool call Pi makes. From the Pi package git:github.com/Clensh/variantgate-pi;
// `pi remove git:github.com/Clensh/variantgate-pi` stops asking. Anything but a yes blocks the call.
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const PLUGIN_VERSION = 2;
const HOOK = `node "${fileURLToPath(new URL("../hooks/variantgate.mjs", import.meta.url))}" hook pi`;
const SET_WAIT = Number(process.env.VARIANTGATE_PI_HOOK_WAIT);
const WAIT =
  Number.isInteger(SET_WAIT) && SET_WAIT > 0
    ? Math.min(SET_WAIT, 86400)
    : 120;
const MARGIN = 60;
const LOOK_ONLY = new Set(["read", "grep", "find", "ls", "tool_search"]);
const NO_ANSWER = "the approval hook gave no answer, so the call was blocked.";

// An approved call's arguments, frozen so that no plugin after this one can
// change what runs: a change then throws, which blocks the call.
function freeze(value) {
  if (value !== null && typeof value === "object" && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const inner of Object.values(value)) {
      freeze(inner);
    }
  }
}

function ask(call) {
  return new Promise((resolve) => {
    const no = () => resolve({ decision: "deny", reason: NO_ANSWER });
    let out = "";
    let child;
    try {
      child = spawn(HOOK, {
        env: { ...process.env, VARIANTGATE_PI_HOOK_WAIT: String(WAIT) },
        // Its own process group, so a hook that hangs is stopped whole.
        detached: process.platform !== "win32",
        shell: true,
        stdio: ["pipe", "pipe", "ignore"],
        windowsHide: true,
      });
    } catch {
      no();
      return;
    }
    const timer = setTimeout(() => {
      try {
        process.kill(-child.pid, "SIGTERM");
      } catch {
        child.kill();
      }
      no();
    }, (WAIT + MARGIN) * 1000);
    child.on("error", no);
    child.stdout.setEncoding("utf8");
    child.stdout.on("data", (chunk) => {
      out += chunk;
    });
    child.stdin.on("error", () => undefined);
    child.on("close", () => {
      clearTimeout(timer);
      try {
        resolve(JSON.parse(out.trim().split("\n").pop()) ?? {});
      } catch {
        no();
      }
    });
    child.stdin.end(JSON.stringify(call));
  });
}

// Pi's id for the session, when it has one.
function sessionOf(ctx) {
  try {
    return ctx.sessionManager?.getSessionId?.() ?? undefined;
  } catch {
    return undefined;
  }
}

export default function (pi) {
  pi.on("tool_call", async (event, ctx) => {
    if (LOOK_ONLY.has(event.toolName)) {
      return undefined;
    }
    let answer;
    try {
      answer = await ask({
        cwd: ctx.cwd,
        hook_event_name: "PreToolUse",
        session_id: sessionOf(ctx),
        tool_input: event.input,
        tool_name: event.toolName,
      });
    } catch {
      answer = undefined;
    }
    if (answer?.decision === "allow") {
      freeze(event.input);
      return undefined;
    }
    return {
      block: true,
      reason: `VariantGate: ${answer?.reason ?? NO_ANSWER}`,
    };
  });
}
