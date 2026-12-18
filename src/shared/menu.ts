interface MenuPayload {
  id: string;
  checked?: boolean;
}

type Action = (payload?: MenuPayload) => void;

const actions: Record<string, Action> = {};
const lastFiredAt = new Map<string, number>();

export function register(id: string, fn: Action): void {
  actions[id] = fn;
}

export function registerMany(map: Record<string, Action>): void {
  Object.assign(actions, map);
}

export function fire(id: string, payload?: MenuPayload): void {
  const fn = actions[id];
  if (!fn) return;
  const now = Date.now();
  if (now - (lastFiredAt.get(id) ?? 0) < 200) return;
  lastFiredAt.set(id, now);
  fn(payload);
}
