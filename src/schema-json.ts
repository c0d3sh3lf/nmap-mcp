// src/schema-json.ts
// JSON Schema Draft-07 shapes (no Zod)
export const PingInputSchema = {
  $schema: "http://json-schema.org/draft-07/schema#",
  type: "object",
  additionalProperties: false,
  properties: {},
  required: []
} as const;

export const RunNmapInputSchema = {
  $schema: "http://json-schema.org/draft-07/schema#",
  type: "object",
  additionalProperties: false,
  properties: {
    target: { type: "string", minLength: 1, description: "IPv4 or hostname" },
    topPorts: { type: "integer", minimum: 1, maximum: 1000, default: 100 },
    timing:  { type: "string", enum: ["T0","T1","T2","T3","T4","T5"], default: "T3" },
    udp:     { type: "boolean", default: false }
  },
  required: ["target"]
} as const;
