import { promisify } from "node:util";
import { execFile } from "node:child_process";
import { parseStringPromise } from "xml2js";
import { RunNmapInput } from "./schema.js";

const execFileAsync = promisify(execFile);

// Build a conservative, privilege-friendly arg list.
// Defaults to TCP connect scan `-sT` (works without CAP_NET_RAW).
function buildArgs(opts: RunNmapInput): string[] {
  const args: string[] = [
    "-oX",
    "-", // XML to stdout for stable parsing
    "-Pn", // don't ping first (avoids raw socket ping)
    "-sT", // TCP connect scan; avoids SYN raw sockets
    `--top-ports`,
    String(opts.topPorts),
    `-${opts.timing}`, // e.g., -T3
  ];

  if (opts.serviceDetection) args.push("-sV");
  if (opts.osDetect) args.push("-O"); // may need privileges; leave off by default
  if (opts.udp) args.push("-sU"); // may need CAP_NET_RAW; container note below

  // allow-listed extras only
  args.push(...(opts.extraArgs ?? []));

  args.push(opts.target);
  return args;
}

export async function runNmapRaw(input: RunNmapInput) {
  const args = buildArgs(input);
  const started = new Date();
  const { stdout } = await execFileAsync("nmap", args, {
    timeout: 5 * 60 * 1000,
    maxBuffer: 20 * 1024 * 1024,
  });
  const finished = new Date();
  const runtimeSeconds = Math.max(
    0,
    (finished.getTime() - started.getTime()) / 1000,
  );

  const xml = await parseStringPromise(stdout, {
    explicitArray: false,
    mergeAttrs: true,
  });
  // Build a concise JSON result
  const runStats = xml?.nmaprun?.runstats;
  const hosts = runStats?.hosts ?? {};
  const hostsUp = Number(hosts?.up ?? 0);
  const hostsDown = Number(hosts?.down ?? 0);

  const ports: Array<{
    port: number;
    proto: "tcp" | "udp";
    state: string;
    reason?: string;
    service?: {
      name?: string;
      product?: string;
      version?: string;
      extrainfo?: string;
    };
  }> = [];

  const host = xml?.nmaprun?.host;
  const portList = host?.ports?.port ?? [];
  const list = Array.isArray(portList) ? portList : portList ? [portList] : [];
  for (const p of list) {
    const state = p?.state?.state;
    const reason = p?.state?.reason;
    const service = p?.service
      ? {
          name: p.service.name,
          product: p.service.product,
          version: p.service.version,
          extrainfo: p.service.extrainfo,
        }
      : undefined;

    ports.push({
      port: Number(p.portid),
      proto: p.protocol === "udp" ? "udp" : "tcp",
      state,
      reason,
      service,
    });
  }

  return {
    target: input.target,
    started: started.toISOString(),
    runtimeSeconds,
    summary: {
      hostsUp,
      hostsDown,
      scannedPorts: list.length || undefined,
    },
    ports,
  };
}
