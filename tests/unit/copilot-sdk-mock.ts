import { vi } from "vitest";
import type { CopilotClientOptions, SessionConfig, SessionEvent, MessageOptions } from "@github/copilot-sdk";
import { DEFAULT_COPILOT_MODEL } from "@/features/analyses/ai-contract";
import { copilotModelFixture } from "./copilot-fixture";

const session = {
    sessionId: "unit-copilot-session",
    sendAndWait: vi.fn<(options: MessageOptions, timeout?: number) => Promise<{ data: { content: string } } | undefined>>(),
    abort: vi.fn<() => Promise<void>>(),
    disconnect: vi.fn<() => Promise<void>>(),
    on: vi.fn<(listener: (event: SessionEvent) => void) => () => void>(),
    rpc: { model: { getCurrent: vi.fn() }, tools: { initializeAndValidate: vi.fn(), getCurrentMetadata: vi.fn() } },
};
export const copilotMock = {
  options: undefined as CopilotClientOptions | undefined,
  listener: undefined as ((event: SessionEvent) => void) | undefined,
  session,
  client: {
    start: vi.fn<() => Promise<void>>(), stop: vi.fn<() => Promise<Error[]>>(), forceStop: vi.fn<() => Promise<void>>(),
    getAuthStatus: vi.fn(), listModels: vi.fn(),
    createSession: vi.fn<(config: SessionConfig) => Promise<typeof session>>(),
    deleteSession: vi.fn<() => Promise<void>>(),
  },
};

export function resetCopilotMock(content: unknown, model = DEFAULT_COPILOT_MODEL) {
  vi.resetAllMocks();
  copilotMock.options = undefined; copilotMock.listener = undefined;
  copilotMock.client.start.mockResolvedValue(); copilotMock.client.stop.mockResolvedValue([]);
  copilotMock.client.forceStop.mockResolvedValue(); copilotMock.client.deleteSession.mockResolvedValue();
  copilotMock.client.getAuthStatus.mockResolvedValue({ isAuthenticated: true, authType: "user" });
  copilotMock.client.listModels.mockResolvedValue([copilotModelFixture(model)]);
  copilotMock.client.createSession.mockResolvedValue(copilotMock.session);
  copilotMock.session.sendAndWait.mockImplementation(async () => ({ data: { content: JSON.stringify(content) } }));
  copilotMock.session.abort.mockResolvedValue(); copilotMock.session.disconnect.mockResolvedValue();
  copilotMock.session.on.mockImplementation((listener) => { copilotMock.listener = listener; return vi.fn(); });
  copilotMock.session.rpc.model.getCurrent.mockResolvedValue({ modelId: model });
  copilotMock.session.rpc.tools.initializeAndValidate.mockResolvedValue({});
  copilotMock.session.rpc.tools.getCurrentMetadata.mockResolvedValue({ tools: [] });
}
