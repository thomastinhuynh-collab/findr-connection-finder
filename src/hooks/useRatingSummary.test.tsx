import { renderHook, waitFor, cleanup } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useRatingSummary } from "./useRatingSummary";

const rpc = vi.hoisted(() => vi.fn(async () => ({
  data: [{ average: "4.8", total: 23, as_findr: 20, as_buyr: 3 }], error: null,
})));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc } }));
afterEach(() => { cleanup(); rpc.mockClear(); });

describe("useRatingSummary", () => {
  it("loads public aggregate without an auth provider or a signed-in user", async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const { result } = renderHook(() => useRatingSummary("u"), {
      wrapper: ({ children }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>,
    });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(rpc).toHaveBeenCalledWith("get_rating_summary", { p_user_id: "u" });
    expect(result.current.data).toEqual({ average: 4.8, count: 23, asFindr: 20, asBuyr: 3 });
  });
});