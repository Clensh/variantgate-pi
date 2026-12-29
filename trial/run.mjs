import { execFile } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { filename, note, startModel } from "./model.mjs";
import { report } from "./report.mjs";

const extension = fileURLToPath(new URL("./observe.js", import.meta.url));
const args = [
  "--offline",
  "--no-session",
  "--no-extensions",
  "--no-mcp",
  "--no-context-files",
  "--no-skills",
  "--no-prompt-templates",
  "--tools",
  "read,write",
  "-e",
  extension,
  "--model",
  "localtrial/trial",
  "-p",
  "Read the note and write the trial file.",
];
const inbox = process.argv[2] === "--inbox";

async function run(folder) {
  const agent = join(folder, "agent");
  await mkdir(agent);
  await writeFile(join(folder, "note.txt"), note);
  const model = await startModel();
  try {
    await writeFile(join(agent, "models.json"), JSON.stringify(model.config));
    const {
      PATH,
      HOME,
      XDG_CONFIG_HOME,
      VARIANTGATE_KEY,
      VARIANTGATE_CONFIG_DIR,
      VARIANTGATE_API_URL,
    } = process.env;
    const env = {
      HOME: inbox ? HOME : folder,
      PATH,
      PI_CODING_AGENT_DIR: agent,
      ...(inbox
        ? {
            VARIANTGATE_API_URL,
            VARIANTGATE_CONFIG_DIR,
            VARIANTGATE_KEY,
            XDG_CONFIG_HOME,
          }
        : { VARIANTGATE_CONFIG_DIR: agent }),
    };
    const result = promisify(execFile)("pi", args, {
      cwd: folder,
      env,
      timeout: inbox ? 210_000 : 30_000,
    });
    result.child.stdin.end();
    const { stderr } = await result;
    const file = join(folder, filename);
    const contents = existsSync(file)
      ? await readFile(file, "utf8")
      : undefined;
    return report(model.results, contents, inbox, stderr);
  } finally {
    model.close();
  }
}

if (process.argv.length > (inbox ? 3 : 2)) {
  throw new Error("Usage: node trial/run.mjs [--inbox]");
}
const scratch = await mkdtemp(join(tmpdir(), "vg-pi-"));
try {
  if (inbox) {
    process.stdout.write(
      `Check the inbox for pi / file.write / ${filename}.\n`
    );
  }
  process.stdout.write(`${await run(scratch)}\n`);
} catch (error) {
  let message =
    "Trial failed. Check Pi 1.12.0 and use a complete clone of variantgate-pi.";
  if (error.message === "Missing login") {
    message = "Run node hooks/variantgate.mjs login first.";
  } else if (error.code === "ENOENT") {
    message = "Install Pi and check your PATH.";
  }
  process.stderr.write(`${message}\n`);
  process.exitCode = 1;
} finally {
  await rm(scratch, { force: true, recursive: true });
}
