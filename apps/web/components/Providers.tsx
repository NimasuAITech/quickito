"use client";

import { useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

export function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            // Short staleTime + refetch on mount/reconnect so navigating back to
            // a client-hook page (messages, announcement/live lists) always
            // reflects the latest DB state instead of serving a stale cache.
            staleTime: 1000 * 30,
            refetchOnMount: "always",
            refetchOnWindowFocus: true,
            retry: 2,
          },
        },
      })
  );

  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}

