"use client";
import { MutationCache, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MotionConfig } from "motion/react";
import { useState, type ReactNode } from "react";
import { Toaster, toast } from "sonner";
import { ApiError, errorMessage } from "@/lib/api";

export function Providers({ children }: { children: ReactNode }) {
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 15_000,
            // Asking again will not fix a 4xx
            retry: (count, error) => count < 2 && !(error instanceof ApiError && error.status >= 400 && error.status < 500),
          },
        },
        mutationCache: new MutationCache({ onError: (error) => toast.error(errorMessage(error)) }),
      }),
  );
  return (
    <QueryClientProvider client={client}>
      <MotionConfig reducedMotion="user">{children}</MotionConfig>
      <Toaster position="top-center" richColors toastOptions={{ style: { fontFamily: "inherit", fontSize: "1rem" } }} />
    </QueryClientProvider>
  );
}
