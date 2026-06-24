import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Changelog | Enlaye",
  description: "Enlaye release notes by version codename.",
};

const Layout = ({ children }: { children: React.ReactNode }) => children;
export default Layout;
