import Link from "next/link";
import { PublicNavbar } from "./public-navbar";
import { BrandMark } from "./brand-mark";
import { COMPANY } from "@/lib/company";

export { PublicNavbar };

export function PublicFooter() {
  return (
    <footer className="w-full py-14 bg-graphite relative z-10 text-sm text-on-surface-variant">
      <div className="max-w-7xl mx-auto px-5 sm:px-8 lg:px-12 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-8">
        <div className="space-y-3">
          <Link
            href="/"
            aria-label="AlloySphere Home"
            className="inline-flex items-center gap-2 text-white"
          >
            <BrandMark className="h-6 w-6 text-primary" />
            <span className="font-bold text-base">AlloySphere</span>
          </Link>
          <p className="max-w-xs text-sm text-on-surface-variant leading-relaxed">
            Where early-stage startups show their work, hire their first team and meet investors.
          </p>
        </div>

        <div>
          <h3 className="text-sm font-semibold text-white mb-3">
            Explore
          </h3>
          <ul className="space-y-2.5 text-sm">
            <li>
              <Link href="/discover" className="hover:text-white transition-colors">
                Startups
              </Link>
            </li>
            <li>
              <Link href="/opportunities" className="hover:text-white transition-colors">
                Open roles
              </Link>
            </li>
            <li>
              <Link href="/pricing" className="hover:text-white transition-colors">
                Pricing
              </Link>
            </li>
            <li>
              <Link href="/insights" className="hover:text-white transition-colors">
                Guides
              </Link>
            </li>
          </ul>
        </div>

        <div>
          <h3 className="text-sm font-semibold text-white mb-3">
            Company
          </h3>
          <ul className="space-y-2.5 text-sm">
            <li>
              <Link href="/about" className="hover:text-white transition-colors">
                About
              </Link>
            </li>
            <li>
              <Link href="/contact" className="hover:text-white transition-colors">
                Contact and support
              </Link>
            </li>
            <li>
              <Link href="/terms" className="hover:text-white transition-colors">
                Terms of Service
              </Link>
            </li>
            <li>
              <Link href="/privacy" className="hover:text-white transition-colors">
                Privacy Policy
              </Link>
            </li>
            <li>
              <Link href="/sitemap.xml" className="hover:text-white transition-colors">
                Sitemap
              </Link>
            </li>
          </ul>
        </div>

        <div>
          <h3 className="text-sm font-semibold text-white mb-3">
            Get started
          </h3>
          <ul className="space-y-2.5 text-sm">
            <li>
              <Link href="/role-selection" className="hover:text-white transition-colors">
                Start free
              </Link>
            </li>
            <li>
              <Link href="/login" className="hover:text-white transition-colors">
                Sign in
              </Link>
            </li>
            <li>
              <a
                href="mailto:support@alloysphere.online"
                className="hover:text-white transition-colors break-all"
              >
                support@alloysphere.online
              </a>
            </li>
          </ul>
        </div>
      </div>

      <div className="max-w-7xl mx-auto mt-10 px-5 sm:px-8 lg:px-12 pt-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-center sm:text-left">
        <div className="space-y-1">
          <p>
            &copy; {new Date().getFullYear()} {COMPANY.legalName}. All rights reserved.
          </p>
          {(COMPANY.cin || COMPANY.registeredAddress.length > 0) && (
            <p className="text-[11px] text-on-surface-variant/80">
              {COMPANY.cin && <>CIN: {COMPANY.cin}</>}
              {COMPANY.cin && COMPANY.registeredAddress.length > 0 && ". "}
              {COMPANY.registeredAddress.length > 0 && (
                <>Registered office: {COMPANY.registeredAddress.join(", ")}</>
              )}
            </p>
          )}
        </div>
      </div>
    </footer>
  );
}
