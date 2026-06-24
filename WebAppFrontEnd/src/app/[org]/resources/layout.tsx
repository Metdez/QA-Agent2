import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Resources | Enlaye",
  description: "Enlaye Platform Resources - Help and Legal Information",
};

const Layout = ({ children }: { children: React.ReactNode }) => children;
export default Layout;
