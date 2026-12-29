# VariantGate for Pi

A [Pi](https://github.com/earendil-works/pi) extension that asks a person before Pi runs a shell command, writes or edits a file, runs a codemode script or uses an MCP or extension tool. The person approves or denies from the [VariantGate](https://variantgate.com/?utm_source=github&utm_medium=pi-readme) inbox, a phone notification, Slack, Teams or Telegram. A no blocks that call and tells the model why.

Pi itself asks nobody: its security docs say it "does not ask for approval before every tool call". This adds the approval step, in the terminal app, in `pi -p` and in JSON and RPC modes.

## Try a write without an account

With Pi 1.12.0 on your PATH and Node.js 22.19 or later, run

```sh
git clone --depth 1 https://github.com/Clensh/variantgate-pi
cd variantgate-pi
node trial/run.mjs
```

A scripted model on localhost asks Pi to read a note and write
`variantgate-pi-trial.txt`. Pi uses its real tools in a temporary directory.
The trial ignores saved keys and loads this extension for one run only.
It needs no model subscription. Expect
`Read succeeded. VariantGate blocked the write. No file was created.`

To decide the same write in [your inbox](https://variantgate.com/login?from=pi-trial&utm_source=github&utm_medium=readme&utm_campaign=pi_trial), use the bundled CLI from that folder.

```sh
node hooks/variantgate.mjs login
node trial/run.mjs --inbox
```

Deny the first request from `pi`. Run the second command again and approve.
The trial checks the extension's decision and the file contents, then removes
the temporary directory. Inbox mode sends the trial file name, text and
temporary working path to VariantGate. Existing rules can answer the request.
The login saves a key. To keep using the extension, install it below and skip login.

## Install

Needs Pi 1.10 or later and Node.js 20 or later.

```sh
pi install git:github.com/Clensh/variantgate-pi
```

Then give it an agent key, once per computer:

```sh
npx -y https://variantgate.com/sdk/variantgate-agent-0.33.0.tgz login
```

That opens the browser to sign in or make a free account and saves a key on this computer. Or make a key on the Agents page at [variantgate.com](https://variantgate.com/login?from=pi-readme) and set `VARIANTGATE_KEY` in the environment Pi starts in.

Start Pi again, or run `/reload`. Every call except the tools that only look (`read`, `grep`, `find`, `ls`, `tool_search`) now waits for a yes.

## How it behaves

- **Approved:** the call runs. Its arguments are frozen, so an extension loaded after this one cannot change what runs; trying to blocks the call.
- **Denied, approved with changes, expired or withdrawn:** the call is blocked with the reason, and the model goes on with the rest of its turn.
- **No key, the service cannot be reached, or Node.js is missing:** the call is blocked. Pi also blocks a call when an extension's handler throws.
- **Nobody answers in 120 seconds:** the request is withdrawn and the call is blocked. Pi gives an extension no time limit; set `VARIANTGATE_PI_HOOK_WAIT` (in seconds) in Pi's environment to wait longer.
- **codemode:** the script is asked about, and so is each tool call it makes, because Pi passes those through the same handler.

Requests are named `pi` in the inbox, grouped by Pi session, and use the same action names as the Claude Code hook (`shell.run`, `file.write`, `file.edit`, `mcp.<server>.<tool>`), so one set of rules covers both.

## What is in this repository

- `extensions/variantgate.js`: the extension, the same file `variantgate setup pi` writes into `~/.pi/agent/extensions/`. Plain JavaScript with nothing to install. Use one or the other: with both, each call is asked about twice.
- `hooks/variantgate.mjs`: the open-source `variantgate` command ([packages/agent](https://github.com/Clensh/variantgate-agent/tree/main/packages/agent)) bundled into one file, built from the same commit. The extension runs it with Node.js for each call, so nothing is downloaded when Pi runs.

Pin a release if you want to review one commit: `pi install git:github.com/Clensh/variantgate-pi@<commit>`.

Remove it with `pi remove git:github.com/Clensh/variantgate-pi`.

Guide: [variantgate.com/docs/integrations/pi](https://variantgate.com/docs/integrations/pi?utm_source=github&utm_medium=pi-readme). MIT licensed.
