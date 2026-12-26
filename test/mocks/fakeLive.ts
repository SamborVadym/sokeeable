type Handler = (message: { event?: unknown; payload?: unknown }) => void;
type StatusCallback = (status: string) => void;

/**
 * Just enough of Supabase Realtime for live signals: `channel(topic)` / `removeChannel`, with `send` to deliver a
 * broadcast to a topic and `status` to say whether the connection is up (nothing is connected until a test says so).
 */
export const fakeLive = () => {
  const channels = new Map<string, { handler: Handler | null; status: StatusCallback | null; config: unknown }>();
  const removed: string[] = [];

  const channel = jest.fn((topic: string, options: { config?: unknown } = {}) => {
    const entry = { handler: null as Handler | null, status: null as StatusCallback | null, config: options.config };
    channels.set(topic, entry);
    const api = {
      topic,
      on: (_type: string, _filter: unknown, handler: Handler) => {
        entry.handler = handler;
        return api;
      },
      subscribe: (status: StatusCallback) => {
        entry.status = status;
        return api;
      },
    };
    return api;
  });
  const removeChannel = jest.fn(async (api: { topic: string }) => {
    removed.push(api.topic);
    channels.delete(api.topic);
    return 'ok';
  });

  return {
    live: { channel, removeChannel },
    channel,
    removeChannel,
    removed,
    topics: () => [...channels.keys()],
    configOf: (topic: string) => channels.get(topic)?.config,
    send: (topic: string, event: unknown, payload: unknown) => channels.get(topic)?.handler?.({ event, payload }),
    status: (topic: string, status: string) => channels.get(topic)?.status?.(status),
  };
};
