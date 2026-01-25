import { z } from 'zod';

declare const RunNmapInput: z.ZodObject<{
    target: z.ZodString;
    topPorts: z.ZodOptional<z.ZodDefault<z.ZodNumber>>;
    timing: z.ZodOptional<z.ZodDefault<z.ZodEnum<["T0", "T1", "T2", "T3", "T4", "T5"]>>>;
    udp: z.ZodOptional<z.ZodDefault<z.ZodBoolean>>;
    serviceDetection: z.ZodOptional<z.ZodDefault<z.ZodBoolean>>;
    osDetect: z.ZodOptional<z.ZodDefault<z.ZodBoolean>>;
    extraArgs: z.ZodOptional<z.ZodDefault<z.ZodArray<z.ZodString, "many">>>;
}, "strip", z.ZodTypeAny, {
    target: string;
    topPorts?: number | undefined;
    timing?: "T0" | "T1" | "T2" | "T3" | "T4" | "T5" | undefined;
    udp?: boolean | undefined;
    serviceDetection?: boolean | undefined;
    osDetect?: boolean | undefined;
    extraArgs?: string[] | undefined;
}, {
    target: string;
    topPorts?: number | undefined;
    timing?: "T0" | "T1" | "T2" | "T3" | "T4" | "T5" | undefined;
    udp?: boolean | undefined;
    serviceDetection?: boolean | undefined;
    osDetect?: boolean | undefined;
    extraArgs?: string[] | undefined;
}>;
type RunNmapInput = z.infer<typeof RunNmapInput>;
declare const RunNmapOutput: z.ZodObject<{
    command: z.ZodString;
    exitCode: z.ZodNumber;
    stdout: z.ZodString;
    stderr: z.ZodString;
}, "strip", z.ZodTypeAny, {
    command: string;
    exitCode: number;
    stdout: string;
    stderr: string;
}, {
    command: string;
    exitCode: number;
    stdout: string;
    stderr: string;
}>;
type RunNmapOutputType = z.infer<typeof RunNmapOutput>;

export { RunNmapInput, RunNmapOutput, type RunNmapOutputType };
