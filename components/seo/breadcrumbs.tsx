import Link from "next/link";
import { buildBreadcrumbSchema, type BreadcrumbItem } from "@/lib/seo/jsonld";
import { JsonLd } from "./json-ld";

interface BreadcrumbsProps {
  items: BreadcrumbItem[];
  className?: string;
}

/**
 * Responsive visible breadcrumb navigation paired with BreadcrumbList JSON-LD.
 * All links use canonical relative paths matching canonical URLs.
 */
export function Breadcrumbs({ items, className = "" }: BreadcrumbsProps) {
  if (!items.length) return null;

  return (
    <>
      <JsonLd data={buildBreadcrumbSchema(items)} />
      <nav
        aria-label="Breadcrumb"
        className={`mb-5 flex flex-wrap items-center gap-1.5 text-xs sm:text-sm text-on-surface-variant ${className}`}
      >
        <ol className="flex flex-wrap items-center gap-1.5 list-none p-0 m-0">
          {items.map((item, idx) => {
            const isLast = idx === items.length - 1;
            return (
              <li key={item.path} className="inline-flex items-center gap-1.5 min-w-0">
                {idx > 0 && (
                  <span aria-hidden="true" className="text-white/50 select-none">
                    /
                  </span>
                )}
                {isLast ? (
                  <span
                    aria-current="page"
                    className="font-medium text-white truncate max-w-[220px] sm:max-w-[360px]"
                  >
                    {item.name}
                  </span>
                ) : (
                  <Link
                    href={item.path}
                    className="-my-2 truncate py-2 transition-colors hover:text-white max-w-[160px] sm:max-w-none"
                  >
                    {item.name}
                  </Link>
                )}
              </li>
            );
          })}
        </ol>
      </nav>
    </>
  );
}
