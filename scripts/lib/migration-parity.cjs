const fs = require("fs");
const path = require("path");
const { spawnSync } = require("child_process");

const c = {
  reset: "\x1b[0m",
  bold: "\x1b[1m",
  green: "\x1b[32m",
  yellow: "\x1b[33m",
  red: "\x1b[31m",
  grey: "\x1b[90m",
};

function col(color, text) {
  return `${color}${text}${c.reset}`;
}

function loadDotEnvLocal(env = process.env, cwd = process.cwd()) {
  const envPath = path.resolve(cwd, ".env.local");
  if (!fs.existsSync(envPath)) {
    return;
  }

  const lines = fs.readFileSync(envPath, "utf8").split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) {
      continue;
    }

    const eqIdx = trimmed.indexOf("=");
    if (eqIdx < 0) {
      continue;
    }

    const key = trimmed.slice(0, eqIdx).trim();
    const val = trimmed.slice(eqIdx + 1).trim().replace(/^["']|["']$/g, "");
    if (!env[key]) {
      env[key] = val;
    }
  }
}

function getMigrationDir(cwd = process.cwd()) {
  const candidates = [
    path.resolve(cwd, "supabase", "migrations"),
    path.resolve(cwd, "migrations"),
  ];

  for (const dir of candidates) {
    if (fs.existsSync(dir)) {
      return dir;
    }
  }

  throw new Error(
    "Could not find migrations directory. Expected supabase/migrations/ or migrations/."
  );
}

function getLocalMigrationFiles(cwd = process.cwd()) {
  return fs
    .readdirSync(getMigrationDir(cwd))
    .filter((file) => file.endsWith(".sql"))
    .sort();
}

function extractMigrationVersion(filename) {
  const match = String(filename).match(/^(\d{14})(?:_|\.|$)/);
  return match?.[1] ?? null;
}

function addVersion(target, value) {
  if (typeof value !== "string") {
    return;
  }

  const match = value.match(/\b(\d{14})\b/);
  if (match?.[1]) {
    target.add(match[1]);
  }
}

function parseRemoteVersionsFromMigrationTable(stdout) {
  const versions = new Set();
  const lines = String(stdout).split(/\r?\n/);

  for (const line of lines) {
    if (!/[|│]/.test(line)) {
      continue;
    }

    const columns = line.split(/[|│]/).map((column) => column.trim());
    if (columns.length < 2) {
      continue;
    }

    const [localColumn, remoteColumn] = columns;
    const normalized = `${localColumn} ${remoteColumn}`.toLowerCase();
    if (
      normalized.includes("local") ||
      normalized.includes("remote") ||
      /^[-─\s]+$/.test(line.replace(/[|│]/g, ""))
    ) {
      continue;
    }

    addVersion(versions, remoteColumn);
  }

  return [...versions].sort();
}

function parseRemoteVersionsFromMigrationList(stdout) {
  let parsed;
  try {
    parsed = JSON.parse(stdout);
  } catch (error) {
    const versions = parseRemoteVersionsFromMigrationTable(stdout);
    if (versions.length > 0) {
      return versions;
    }

    throw new Error(
      "Supabase CLI output was neither JSON nor a parseable migration table."
    );
  }

  const versions = new Set();

  function visit(value, key = "") {
    if (value == null) {
      return;
    }

    if (Array.isArray(value)) {
      for (const item of value) {
        visit(item, key);
      }
      return;
    }

    if (typeof value === "string") {
      if (
        key === "remote" ||
        key === "remote_version" ||
        key === "remoteVersion" ||
        key === "version"
      ) {
        addVersion(versions, value);
      }
      return;
    }

    if (typeof value !== "object") {
      return;
    }

    if ("remote" in value) {
      visit(value.remote, "remote");
    }
    if ("remote_version" in value) {
      visit(value.remote_version, "remote_version");
    }
    if ("remoteVersion" in value) {
      visit(value.remoteVersion, "remoteVersion");
    }
    if ("version" in value && !("local" in value)) {
      visit(value.version, "version");
    }
    if ("migrations" in value) {
      visit(value.migrations, "migrations");
    }
    if ("remote" in value === false && "migrations" in value === false) {
      for (const [childKey, childValue] of Object.entries(value)) {
        visit(childValue, childKey);
      }
    }
  }

  visit(parsed);

  return [...versions].sort();
}

function buildSupabaseCliEnv(env) {
  const childEnv = { ...env };
  if (!childEnv.SUPABASE_ACCESS_TOKEN && childEnv.SUPABASE_PAT) {
    childEnv.SUPABASE_ACCESS_TOKEN = childEnv.SUPABASE_PAT;
  }
  return childEnv;
}

function parseCliCommand(value) {
  const command = String(value || "supabase").trim();
  if (!command) {
    return { argsPrefix: [], command: "supabase" };
  }

  const parts = command.split(/\s+/);
  return {
    argsPrefix: parts.slice(1),
    command: parts[0],
  };
}

function resolveSpawnCommand(command, platform = process.platform) {
  if (platform !== "win32" || path.extname(command)) {
    return command;
  }

  if (command === "npx" || command === "npm" || command === "supabase") {
    return `${command}.cmd`;
  }

  return command;
}

const WINDOWS_CMD_METACHAR_PATTERN = /[&|<>^%!;\r\n]/;

function buildSpawnInvocation(command, args, platform = process.platform) {
  if (platform === "win32" && [".bat", ".cmd"].includes(path.extname(command).toLowerCase())) {
    const tokens = [command, ...args];
    if (tokens.some((token) => WINDOWS_CMD_METACHAR_PATTERN.test(String(token)))) {
      throw new Error("Refusing to pass shell metacharacters to Windows cmd.exe shim.");
    }
    return {
      args: ["/d", "/c", tokens.join(" ")],
      command: "cmd.exe",
    };
  }

  return { args, command };
}

function spawnTrustedSupabaseCli(invocation, options) {
  const spawnOptions = {
    ...options,
    encoding: "utf8",
  };

  switch (invocation.command) {
    case "cmd.exe":
      return spawnSync("cmd.exe", invocation.args, spawnOptions);
    case "supabase":
      return spawnSync("supabase", invocation.args, spawnOptions);
    case "supabase.cmd":
      return spawnSync("supabase.cmd", invocation.args, spawnOptions);
    case "npx":
      return spawnSync("npx", invocation.args, spawnOptions);
    case "npx.cmd":
      return spawnSync("npx.cmd", invocation.args, spawnOptions);
    case "npm":
      return spawnSync("npm", invocation.args, spawnOptions);
    case "npm.cmd":
      return spawnSync("npm.cmd", invocation.args, spawnOptions);
    default:
      throw new Error(
        `Untrusted SUPABASE_CLI_COMMAND executable "${invocation.command}". ` +
          'Allowed executables: "supabase", "npx", or "npm".'
      );
  }
}

function runSupabaseMigrationList({ cwd = process.cwd(), env = process.env, runner } = {}) {
  const cli = parseCliCommand(env.SUPABASE_CLI_COMMAND);
  const cliCommand = resolveSpawnCommand(cli.command);
  const cliArgs = [...cli.argsPrefix, "migration", "list", "--linked", "--output", "json"];
  const invocation = buildSpawnInvocation(cliCommand, cliArgs);
  const spawnOptions = {
    cwd,
    env: buildSupabaseCliEnv(env),
    encoding: "utf8",
  };
  const result = runner
    ? runner(invocation.command, invocation.args, spawnOptions)
    : spawnTrustedSupabaseCli(invocation, spawnOptions);

  if (result.error?.code === "ENOENT") {
    throw new Error(
      "Supabase CLI is required for migration parity checks but was not found on PATH.\n" +
        "Install/login the Supabase CLI, set SUPABASE_CLI_COMMAND to a trusted CLI shim, or run this check in CI with SUPABASE_ACCESS_TOKEN/SUPABASE_PAT.\n" +
        "This script no longer calls the unsupported Management API migrations endpoint."
    );
  }

  if (result.error) {
    throw result.error;
  }

  if (result.status !== 0) {
    const output = `${result.stderr || result.stdout || ""}`.trim();
    if (/access token not provided/i.test(output)) {
      throw new Error(
        "Supabase CLI migration list failed because no access token was available.\n" +
          "Run `supabase login`, set SUPABASE_ACCESS_TOKEN, or set SUPABASE_PAT in .env.local/CI.\n" +
          "No token value was printed."
      );
    }

    throw new Error(
      "Supabase CLI migration list failed.\n" +
        (output ? `Output: ${output.slice(0, 1000)}` : "No output was returned.")
    );
  }

  return parseRemoteVersionsFromMigrationList(result.stdout || "[]");
}

function buildMigrationParityReport({ localFiles, remoteVersions }) {
  const localMap = new Map();
  for (const file of localFiles) {
    const version = extractMigrationVersion(file);
    if (version) {
      localMap.set(version, file);
    }
  }

  const remoteSet = new Set(remoteVersions);
  const localSet = new Set(localMap.keys());
  const versions = [...new Set([...localSet, ...remoteSet])].sort();
  const entries = versions.map((version) => {
    const hasLocal = localSet.has(version);
    const isRemote = remoteSet.has(version);
    const filename = localMap.get(version) ?? `(no local file - version ${version})`;

    return {
      filename,
      status: hasLocal && isRemote ? "applied" : hasLocal ? "pending" : "missing",
      version,
    };
  });

  const pendingCount = entries.filter((entry) => entry.status === "pending").length;
  const missingCount = entries.filter((entry) => entry.status === "missing").length;

  return {
    appliedCount: remoteVersions.length,
    entries,
    exitCode: pendingCount > 0 ? 2 : missingCount > 0 ? 3 : 0,
    missingCount,
    pendingCount,
  };
}

function formatMigrationParityReport(result) {
  const lines = [col(c.bold, "\nJnUITS Migration Parity Check\n")];

  for (const entry of result.entries) {
    if (entry.status === "applied") {
      lines.push(col(c.green, "  applied    ") + entry.filename);
    } else if (entry.status === "pending") {
      lines.push(col(c.yellow, "  pending    ") + entry.filename);
    } else {
      lines.push(col(c.red, "  no file    ") + entry.filename);
    }
  }

  lines.push(
    `\n${col(c.bold, "Summary:")}  ` +
      col(c.green, `${result.appliedCount} applied`) +
      "  |  " +
      col(c.yellow, `${result.pendingCount} pending`) +
      "  |  " +
      col(c.red, `${result.missingCount} missing local file`)
  );

  if (result.pendingCount > 0) {
    lines.push(
      "\n" +
        col(c.yellow, "Action needed:") +
        " Apply pending migrations with a reviewed Supabase CLI/db workflow."
    );
  } else if (result.missingCount > 0) {
    lines.push(
      "\n" +
        col(c.red, "Warning:") +
        " Remote migration history contains versions without local files."
    );
  } else {
    lines.push("\n" + col(c.green, "All migration versions match hosted history (SQL content not verified)."));
  }

  return `${lines.join("\n")}\n`;
}

function runMigrationParityCheck({ cwd = process.cwd(), env = process.env, localFiles } = {}) {
  const files = localFiles ?? getLocalMigrationFiles(cwd);
  const remoteVersions = runSupabaseMigrationList({ cwd, env });
  return buildMigrationParityReport({ localFiles: files, remoteVersions });
}

module.exports = {
  buildMigrationParityReport,
  buildSupabaseCliEnv,
  extractMigrationVersion,
  formatMigrationParityReport,
  getLocalMigrationFiles,
  loadDotEnvLocal,
  parseRemoteVersionsFromMigrationTable,
  parseRemoteVersionsFromMigrationList,
  buildSpawnInvocation,
  resolveSpawnCommand,
  runMigrationParityCheck,
  runSupabaseMigrationList,
  spawnTrustedSupabaseCli,
};
