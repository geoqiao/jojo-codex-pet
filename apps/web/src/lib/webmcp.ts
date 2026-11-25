interface ModelContext extends EventTarget {
  registerTool?: (tool: {
    name: string;
    description: string;
    inputSchema: object;
    annotations: { readOnlyHint: boolean };
    execute: (input: Record<string, unknown> | null) => unknown;
  }) => Promise<unknown>;
}

export const getModelContext = () => (document as Document & { modelContext?: ModelContext }).modelContext;

export interface WebMcpSubmitEvent extends SubmitEvent {
  agentInvoked?: boolean;
  respondWith?: (result: Promise<unknown>) => void;
}
