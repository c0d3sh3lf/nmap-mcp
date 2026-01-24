import { RunNmapInput } from './schema.js';
import 'zod';

declare function runNmapRaw(input: RunNmapInput): Promise<{
    target: string;
    started: string;
    runtimeSeconds: number;
    summary: {
        hostsUp: number;
        hostsDown: number;
        scannedPorts: number | undefined;
    };
    ports: {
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
    }[];
}>;

export { runNmapRaw };
