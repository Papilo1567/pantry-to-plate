import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { profileSchema } from "./contracts";

const fake = vi.hoisted(() => ({
  uid: "account-a",
  callbacks: new Map<
    string,
    (snapshot: {
      exists: () => boolean;
      data: () => unknown;
      metadata: { hasPendingWrites: boolean };
    }) => void
  >(),
  docs: new Map<string, unknown>(),
  writes: vi.fn(),
}));
vi.mock("./provider", () => ({ useAccount: () => ({ user: { uid: fake.uid }, ready: true }) }));
vi.mock("./firebase", () => ({ getFirebase: async () => ({ db: {} }) }));
vi.mock("firebase/firestore", () => ({
  doc: (_db: unknown, ...parts: string[]) => parts.join("/"),
  onSnapshot: (
    path: string,
    _options: { includeMetadataChanges: boolean },
    callback: typeof fake.callbacks extends Map<string, infer C> ? C : never,
  ) => {
    fake.callbacks.set(path, callback);
    queueMicrotask(() =>
      callback({
        exists: () => fake.docs.has(path),
        data: () => fake.docs.get(path),
        metadata: { hasPendingWrites: false },
      }),
    );
    return () => fake.callbacks.delete(path);
  },
  setDoc: async (path: string, data: unknown) => {
    fake.writes(path, data);
    fake.docs.set(path, data);
    fake.callbacks.get(path)?.({
      exists: () => true,
      data: () => data,
      metadata: { hasPendingWrites: false },
    });
  },
}));
import { useSyncedState } from "./use-synced-state";

afterEach(() => {
  cleanup();
  fake.callbacks.clear();
  fake.docs.clear();
  fake.writes.mockClear();
  fake.uid = "account-a";
});
describe("saved Firebase profile syncing", () => {
  it("reads the existing account profile before writing and restores it on another mount", async () => {
    fake.docs.set("users/account-a/state/profile", { displayName: "Jesse" });
    const first = renderHook(() => useSyncedState("profile", profileSchema, { displayName: "" }));
    await waitFor(() => expect(first.result.current[0].displayName).toBe("Jesse"));
    expect(fake.writes).not.toHaveBeenCalled();
    act(() => first.result.current[1]({ displayName: "Jesse Cook" }));
    await waitFor(() =>
      expect(fake.docs.get("users/account-a/state/profile")).toEqual({ displayName: "Jesse Cook" }),
    );
    await waitFor(() => expect(first.result.current[2].saving).toBe(false));
    first.unmount();
    const second = renderHook(() => useSyncedState("profile", profileSchema, { displayName: "" }));
    await waitFor(() => expect(second.result.current[0].displayName).toBe("Jesse Cook"));
  });
  it("does not copy one account’s profile into a different account", async () => {
    fake.docs.set("users/account-a/state/profile", { displayName: "Private name" });
    const hook = renderHook(() => useSyncedState("profile", profileSchema, { displayName: "" }));
    await waitFor(() => expect(hook.result.current[0].displayName).toBe("Private name"));
    fake.uid = "account-b";
    hook.rerender();
    await waitFor(() => expect(hook.result.current[0].displayName).toBe(""));
    await waitFor(() =>
      expect(fake.docs.get("users/account-b/state/profile")).toEqual({ displayName: "" }),
    );
  });
});
