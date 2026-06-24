"use client";

import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { cn } from "@/lib/utils";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import React from "react";

interface BreadcrumbNavProps {
  currentPath: string[];
  rootUrl: string;
  className?: string;
}

const BreadcrumbNav = ({
  currentPath,
  rootUrl,
  className,
}: BreadcrumbNavProps) => {
  const router = useRouter();
  const t = useTranslations();

  const handleBreadcrumbClick = (index: number) => {
    const newPath = currentPath.slice(0, index);
    const pathString = newPath.join("/");
    const url = `${rootUrl}${pathString ? `/${pathString}` : ""}`;
    router.push(url);
  };

  return (
    <Breadcrumb className={cn("text-sm", className)}>
      <BreadcrumbList>
        <BreadcrumbItem
          className={cn(currentPath.length === 0 ? "flex" : "hidden md:flex")}
        >
          <BreadcrumbLink onClick={() => handleBreadcrumbClick(0)}>
            {t("home")}
          </BreadcrumbLink>
        </BreadcrumbItem>

        {currentPath.map((folder, index) => (
          <React.Fragment key={index}>
            <BreadcrumbSeparator className="hidden md:block" />
            <BreadcrumbItem
              className={cn(
                index === currentPath.length - 1 ? "" : "hidden md:flex",
              )}
            >
              {index === currentPath.length - 1 ? (
                <BreadcrumbPage>{folder}</BreadcrumbPage>
              ) : (
                <BreadcrumbLink
                  onClick={() => handleBreadcrumbClick(index + 1)}
                >
                  {folder}
                </BreadcrumbLink>
              )}
            </BreadcrumbItem>
          </React.Fragment>
        ))}
      </BreadcrumbList>
    </Breadcrumb>
  );
};

export default BreadcrumbNav;
