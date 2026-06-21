"use client";

import React, { createContext, useContext, useMemo, useState } from "react";

type FieldEventSourcesState = {
  activeSourcesKey: string | null;
  setActiveSourcesKey: (key: string | null) => void;
  autoCollapsedSidebar: boolean;
  setAutoCollapsedSidebar: (value: boolean) => void;
};

const FieldEventSourcesContext = createContext<FieldEventSourcesState | null>(
  null,
);

export const FieldEventSourcesProvider: React.FC<{
  children: React.ReactNode;
}> = ({ children }) => {
  const [activeSourcesKey, setActiveSourcesKey] = useState<string | null>(null);
  const [autoCollapsedSidebar, setAutoCollapsedSidebar] = useState(false);
  const value = useMemo(
    () => ({
      activeSourcesKey,
      setActiveSourcesKey,
      autoCollapsedSidebar,
      setAutoCollapsedSidebar,
    }),
    [activeSourcesKey, autoCollapsedSidebar],
  );
  return (
    <FieldEventSourcesContext.Provider value={value}>
      {children}
    </FieldEventSourcesContext.Provider>
  );
};

export const useFieldEventSourcesState = () => {
  const context = useContext(FieldEventSourcesContext);
  if (!context) {
    throw new Error(
      "useFieldEventSourcesState must be used within FieldEventSourcesProvider",
    );
  }
  return context;
};
