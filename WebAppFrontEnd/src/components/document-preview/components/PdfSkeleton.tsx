import { Skeleton } from "@/components/ui/skeleton";

interface PdfSkeletonProps {
  pageCount?: number;
}

function PdfSkeleton({ pageCount = 1 }: PdfSkeletonProps) {
  return (
    <div className="flex flex-col justify-center items-center w-full px-4">
      {Array.from({ length: pageCount }, (_, i) => (
        <div key={i} className="mb-4 flex w-full flex-col items-center">
          <div className="w-full">
            <div className="relative rounded-sm border border-gray-200 bg-white shadow-lg">
              <div className="space-y-4 p-8">
                <div className="space-y-2">
                  <Skeleton className="h-4 w-3/4" />
                  <Skeleton className="h-4 w-1/2" />
                </div>

                {/* Content blocks */}
                <div className="space-y-6">
                  {/* Text blocks */}
                  {Array.from({ length: 4 }, (__, blockIndex) => (
                    <div key={blockIndex} className="space-y-2">
                      <Skeleton className="h-3 w-full" />
                      <Skeleton className="h-3 w-full" />
                      <Skeleton className="h-3 w-5/6" />
                      <Skeleton className="h-3 w-4/5" />
                    </div>
                  ))}

                  <div className="my-6">
                    <Skeleton className="h-32 w-full rounded-md" />
                    <div className="mt-2 space-y-1">
                      <Skeleton className="mx-auto h-2 w-2/3" />
                      <Skeleton className="mx-auto h-2 w-1/2" />
                    </div>
                  </div>

                  {Array.from({ length: 3 }, (___, blockIndex) => (
                    <div key={`bottom-${blockIndex}`} className="space-y-2">
                      <Skeleton className="h-3 w-full" />
                      <Skeleton className="h-3 w-full" />
                      <Skeleton className="h-3 w-3/4" />
                    </div>
                  ))}
                </div>

                <div className="pt-8">
                  <Skeleton className="mx-auto h-3 w-16" />
                </div>
              </div>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

export default PdfSkeleton;
