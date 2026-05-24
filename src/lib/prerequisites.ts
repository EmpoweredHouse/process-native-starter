import { execSync } from "node:child_process";
import { log } from "./log.js";

interface Prerequisite {
  name: string;
  command: string;
  versionFlag: string;
  minVersion: string;
  extract: (output: string) => string;
  installHint?: string;
}

const PREREQUISITES: Prerequisite[] = [
  {
    name: "Elixir",
    command: "elixir",
    versionFlag: "--version",
    minVersion: "1.17.0",
    extract: (out) => {
      const match = out.match(/Elixir (\d+\.\d+\.\d+)/);
      return match?.[1] ?? "0.0.0";
    },
  },
  {
    name: "Erlang/OTP",
    command: "erl",
    versionFlag: "-eval 'io:format(\"~s\", [erlang:system_info(otp_release)]), halt().' -noshell",
    minVersion: "27",
    extract: (out) => out.trim(),
  },
  {
    name: "Phoenix installer (phx.new)",
    command: "mix",
    versionFlag: "phx.new --version",
    minVersion: "1.7.0",
    extract: (out) => {
      const match = out.match(/(\d+\.\d+\.\d+)/);
      return match?.[1] ?? "0.0.0";
    },
    installHint: "mix archive.install hex phx_new",
  },
  {
    name: "PostgreSQL",
    command: "psql",
    versionFlag: "--version",
    minVersion: "15",
    extract: (out) => {
      const match = out.match(/(\d+)\.\d+/);
      return match?.[1] ?? "0";
    },
  },
  {
    name: "Git",
    command: "git",
    versionFlag: "--version",
    minVersion: "2.0.0",
    extract: (out) => {
      const match = out.match(/(\d+\.\d+\.\d+)/);
      return match?.[1] ?? "0.0.0";
    },
  },
  {
    name: "Node.js",
    command: "node",
    versionFlag: "--version",
    minVersion: "20.0.0",
    extract: (out) => out.trim().replace(/^v/, ""),
  },
  {
    name: "npm",
    command: "npm",
    versionFlag: "--version",
    minVersion: "9.0.0",
    extract: (out) => out.trim(),
  },
  {
    name: "Bun",
    command: "bun",
    versionFlag: "--version",
    minVersion: "1.1.0",
    extract: (out) => out.trim(),
  },
];

function compareVersions(a: string, b: string): number {
  const pa = a.split(".").map(Number);
  const pb = b.split(".").map(Number);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const na = pa[i] ?? 0;
    const nb = pb[i] ?? 0;
    if (na > nb) return 1;
    if (na < nb) return -1;
  }
  return 0;
}

export function checkPrerequisites(): void {
  let failures = 0;

  for (const prereq of PREREQUISITES) {
    try {
      const output = execSync(`${prereq.command} ${prereq.versionFlag}`, {
        encoding: "utf-8",
        stdio: ["pipe", "pipe", "pipe"],
      });
      const version = prereq.extract(output);

      if (compareVersions(version, prereq.minVersion) < 0) {
        log.error(
          `${prereq.name}: found ${version}, need >= ${prereq.minVersion}`
        );
        failures++;
      } else {
        log.success(`${prereq.name} ${version}`);
      }
    } catch {
      const hint = prereq.installHint ?? `install ${prereq.command}`;
      log.error(`${prereq.name}: not found (${hint})`);
      failures++;
    }
  }

  if (failures > 0) {
    throw new Error(
      `${failures} prerequisite(s) missing or outdated. Install them and retry.`
    );
  }
}
