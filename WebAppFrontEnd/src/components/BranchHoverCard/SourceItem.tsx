"use client";

import { DocumentSource } from "@/modules/document/DocumentTree/types";
import { getLogo } from "@/modules/DocumentManagement/getLogo";

export { SourceItem };
export type { SourceItemProps };

interface SourceItemProps {
  source: DocumentSource;
}

function SourceItem({ source }: SourceItemProps) {
  const Logo = getLogo(source);

  return (
    <div className="flex w-full items-center gap-2 px-4 py-1 transition-colors first:rounded-t-xl last:rounded-b-xl hover:bg-slate-200 dark:hover:text-black text-xs">
      <div className="relative">
        {/* eslint-disable-next-line react-hooks/static-components */}
        {Logo && <Logo className="text-inherit" />}
      </div>
      <div className="flex items-center gap-2">
        <span>{source.label}</span>
      </div>
    </div>
  );
}
