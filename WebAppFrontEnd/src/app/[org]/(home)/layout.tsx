import React from "react";
import { HomeLayout as HomeLayoutComponent } from "./_components/home-layout";

function HomeLayout({ children }: { children: React.ReactNode }) {
  return <HomeLayoutComponent>{children}</HomeLayoutComponent>;
}

export default HomeLayout;
