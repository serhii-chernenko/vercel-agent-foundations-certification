import { Sandbox } from "@vercel/sandbox";

const MAX_OUTPUT_LENGTH = 2000;
const KEEP_LATEST_SNAPSHOT_FOREVER = { count: 1, expiration: 0 };
const MEMORY_DIRECTORY = "/vercel/sandbox/memory";
const MEMORY_FILE = `${MEMORY_DIRECTORY}/notes.md`;
const MAX_MEMORY_LENGTH = 4000;
const APPEND_NOTE_SCRIPT = `mkdir -p ${MEMORY_DIRECTORY} && exec 9>${MEMORY_DIRECTORY}/.lock && flock 9 && { grep -qxF -- "$NOTE_LINE" ${MEMORY_FILE} 2>/dev/null || printf '%s\\n' "$NOTE_LINE" >> ${MEMORY_FILE}; }`;

async function getAdminSandbox() {
  const sandbox = await Sandbox.getOrCreate({
    name: "store-admin-workspace",
    persistent: true,
    networkPolicy: "deny-all",
    timeout: 5 * 60 * 1000,
    keepLastSnapshots: KEEP_LATEST_SNAPSHOT_FOREVER,
  });

  if (sandbox.keepLastSnapshots?.expiration !== 0) {
    await sandbox.update({ keepLastSnapshots: KEEP_LATEST_SNAPSHOT_FOREVER });
  }

  return sandbox;
}

function truncateOutput(text: string) {
  if (text.length <= MAX_OUTPUT_LENGTH) {
    return text;
  }

  return `${text.slice(0, MAX_OUTPUT_LENGTH)}\n… output truncated. Print only the final result, not rows.`;
}

export async function writeWorkspaceFile(path: string, content: string) {
  const sandbox = await getAdminSandbox();

  await sandbox.writeFiles([{ path, content: Buffer.from(content) }]);
}

export async function runWorkspaceCommand(command: string) {
  const sandbox = await getAdminSandbox();
  const result = await sandbox.runCommand({
    cmd: "bash",
    args: ["-o", "pipefail", "-c", command],
    timeoutMs: 60 * 1000,
  });
  const [stdout, stderr] = await Promise.all([result.stdout(), result.stderr()]);

  return {
    exitCode: result.exitCode,
    stdout: truncateOutput(stdout),
    stderr: truncateOutput(stderr),
  };
}

function keepNewestNotes(memory: string) {
  const newestNotes: string[] = [];
  let length = 0;

  for (const note of memory.trim().split("\n").reverse()) {
    length += note.length + 1;

    if (length > MAX_MEMORY_LENGTH) {
      break;
    }

    newestNotes.unshift(note);
  }

  return newestNotes.join("\n");
}

export async function readWorkspaceMemory() {
  const sandbox = await getAdminSandbox();
  const memory = await sandbox.readFileToBuffer({ path: MEMORY_FILE });

  return memory ? keepNewestNotes(memory.toString("utf8")) : "";
}

export async function appendWorkspaceMemory(note: string) {
  const sandbox = await getAdminSandbox();
  const result = await sandbox.runCommand({
    cmd: "bash",
    args: ["-o", "pipefail", "-c", APPEND_NOTE_SCRIPT],
    env: { NOTE_LINE: `- ${note}` },
    timeoutMs: 10 * 1000,
  });

  if (result.exitCode !== 0) {
    throw new Error(`Saving the note failed: ${await result.stderr()}`);
  }
}
