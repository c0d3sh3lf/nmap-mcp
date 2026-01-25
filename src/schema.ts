// src/schema.ts
import { z } from "zod";

export const RunNmapInput = z.object({
  target: z.string().min(1, "target (IPv4/hostname) is required"),
  topPorts: z.number().int().min(1).max(1000).default(100).optional(),
  timing: z.enum(["T0", "T1", "T2", "T3", "T4", "T5"]).default("T3").optional(),
  udp: z.boolean().default(false).optional(),
  serviceDetection: z.boolean().default(false).optional(),
  osDetect: z.boolean().default(false).optional(),
  extraArgs: z.array(z.string()).default([]).optional(),
});
export type RunNmapInput = z.infer<typeof RunNmapInput>;
// export type RunNmapInputType = z.infer<typeof RunNmapInput>;

export const RunNmapOutput = z.object({
  command: z.string(),
  exitCode: z.number().int(),
  stdout: z.string(),
  stderr: z.string(),
});
export type RunNmapOutputType = z.infer<typeof RunNmapOutput>;
