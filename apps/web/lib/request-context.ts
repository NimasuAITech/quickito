import { AsyncLocalStorage } from "async_hooks";

interface RequestContext {
  ip: string | null;
  ua: string | null;
}

const storage = new AsyncLocalStorage<RequestContext>();

export function runWithRequestContext<T>(
  ctx: RequestContext,
  fn: () => Promise<T>
): Promise<T> {
  return storage.run(ctx, fn);
}

export function getRequestContext(): RequestContext {
  return storage.getStore() ?? { ip: null, ua: null };
}

