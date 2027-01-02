"use client";

import { createContext, useContext } from "react";

const AiGatewayContext = createContext<boolean>(false);

export function AiGatewayProvider({
  enabled,
  children,
}: {
  enabled: boolean;
  children: React.ReactNode;
}) {
  return (
    <AiGatewayContext.Provider value={enabled}>
      {children}
    </AiGatewayContext.Provider>
  );
}

export function useAiGatewayEnabled(): boolean {
  return useContext(AiGatewayContext);
}
