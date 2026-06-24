import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Tutorials | Enlaye",
  description: "Enlaye platform tutorials and guided walkthroughs",
};

const Layout = ({ children }: { children: React.ReactNode }) => children;
export default Layout;
