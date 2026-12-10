import { Sandbox } from "@vercel/sandbox";

const MAX_OUTPUT_LENGTH = 2000;
const KEEP_LATEST_SNAPSHOT_FOREVER = { count: 1, expiration: 0 };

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
