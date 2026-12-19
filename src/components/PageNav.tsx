import { Pagination, PaginationContent, PaginationItem, PaginationNext, PaginationPrevious } from "@/components/ui/pagination";

/** Prev/next pager built on shadcn Pagination. Pass hrefs, or null when that direction is unavailable. */
export function PageNav({ page, pages, prevHref, nextHref, prevText = "Previous", nextText = "Next" }: {
  page: number;
  pages: number;
  prevHref: string | null;
  nextHref: string | null;
  prevText?: string;
  nextText?: string;
}) {
  return (
    <Pagination aria-label="Pagination" className="mx-0 justify-start">
      <PaginationContent>
        {prevHref && (
          <PaginationItem>
            <PaginationPrevious href={prevHref} text={prevText} />
          </PaginationItem>
        )}
        <PaginationItem>
          <span className="px-2 text-sm text-muted-foreground">Page {page} of {pages}</span>
        </PaginationItem>
        {nextHref && (
          <PaginationItem>
            <PaginationNext href={nextHref} text={nextText} />
          </PaginationItem>
        )}
      </PaginationContent>
    </Pagination>
  );
}
