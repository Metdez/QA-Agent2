import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Help | Enlaye",
  description: "Enlaye Platform Help and FAQ",
};

const Layout = ({ children }: { children: React.ReactNode }) => children;
export default Layout;
