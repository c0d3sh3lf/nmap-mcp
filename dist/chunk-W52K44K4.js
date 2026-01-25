// src/nmap.ts
import { promisify } from "util";
import { execFile } from "child_process";
import { parseStringPromise } from "xml2js";
var execFileAsync = promisify(execFile);
function buildArgs(opts) {
  const args = [
    "-oX",
    "-",
    // XML to stdout for stable parsing
    "-Pn",
    // don't ping first (avoids raw socket ping)
    "-sT",
    // TCP connect scan; avoids SYN raw sockets
    `--top-ports`,
    String(opts.topPorts),
    `-${opts.timing}`
    // e.g., -T3
  ];
  if (opts.serviceDetection) args.push("-sV");
  if (opts.osDetect) args.push("-O");
  if (opts.udp) args.push("-sU");
  args.push(...opts.extraArgs ?? []);
  args.push(opts.target);
  return args;
}
async function runNmapRaw(input) {
  const args = buildArgs(input);
  const started = /* @__PURE__ */ new Date();
  const { stdout } = await execFileAsync("nmap", args, {
    timeout: 5 * 60 * 1e3,
    maxBuffer: 20 * 1024 * 1024
  });
  const finished = /* @__PURE__ */ new Date();
  const runtimeSeconds = Math.max(
    0,
    (finished.getTime() - started.getTime()) / 1e3
  );
  const xml = await parseStringPromise(stdout, {
    explicitArray: false,
    mergeAttrs: true
  });
  const runStats = xml?.nmaprun?.runstats;
  const hosts = runStats?.hosts ?? {};
  const hostsUp = Number(hosts?.up ?? 0);
  const hostsDown = Number(hosts?.down ?? 0);
  const ports = [];
  const host = xml?.nmaprun?.host;
  const portList = host?.ports?.port ?? [];
  const list = Array.isArray(portList) ? portList : portList ? [portList] : [];
  for (const p of list) {
    const state = p?.state?.state;
    const reason = p?.state?.reason;
    const service = p?.service ? {
      name: p.service.name,
      product: p.service.product,
      version: p.service.version,
      extrainfo: p.service.extrainfo
    } : void 0;
    ports.push({
      port: Number(p.portid),
      proto: p.protocol === "udp" ? "udp" : "tcp",
      state,
      reason,
      service
    });
  }
  return {
    target: input.target,
    started: started.toISOString(),
    runtimeSeconds,
    summary: {
      hostsUp,
      hostsDown,
      scannedPorts: list.length || void 0
    },
    ports
  };
}

export {
  runNmapRaw
};
