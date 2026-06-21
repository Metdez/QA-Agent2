"use client";

import { useAuth } from "@clerk/nextjs";
import React, { useMemo } from "react";
import { BackendFetchClient, getBackendFetch } from "./shared";

export {
  BackendProvider,
  useBackend,
  type BackendClient,
  type BackendFetchClient,
};

type BackendClient = { client: BackendFetchClient };

const BackendContext = React.createContext<BackendClient | null>(null);

const useBackend = () => {
  const context = React.useContext(BackendContext);
  if (!context)
    throw new Error("useBackend must be used within a BackendProvider");
  return context;
};

const BackendProvider: React.FC<React.PropsWithChildren> = ({ children }) => {
  const { getToken } = useAuth();
  const client = useMemo(() => {
    const fetchClient = getBackendFetch(getToken);
    return { client: fetchClient };
  }, [getToken]);

  return (
    <BackendContext.Provider value={client}>{children}</BackendContext.Provider>
  );
};
