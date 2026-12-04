import Link from "next/link";
import { PublicNavbar } from "./public-navbar";
import { COMPANY } from "@/lib/company";

export { PublicNavbar };

export function PublicFooter() {
  return (
    <footer className="w-full py-12 px-4 sm:px-6 border-t border-white/10 bg-background relative z-10 text-sm text-on-surface-variant">
      <div className="max-w-7xl mx-auto grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-8">
        <div className="space-y-3">
          <Link
            href="/"
            aria-label="AlloySphere Home"
            className="inline-flex items-center gap-2 text-white"
          >
            <span aria-hidden="true" className="material-symbols-outlined text-xl text-primary">
              change_history
            </span>
            <span className="font-bold text-base">AlloySphere</span>
          </Link>
          <p className="text-xs text-on-surface-variant leading-relaxed">
            Collaborative startup ecosystem connecting founders, builders, and investors.
          </p>
        </div>

        <div>
          <h3 className="text-xs font-semibold uppercase tracking-wider text-white mb-3">
            Ecosystem
          </h3>
          <ul className="space-y-2 text-xs">
            <li>
              <Link href="/discover" className="hover:text-white transition-colors">
                Discover Startups
              </Link>
            </li>
            <li>
              <Link href="/opportunities" className="hover:text-white transition-colors">
                Startup Opportunities
              </Link>
            </li>
            <li>
              <Link href="/insights" className="hover:text-white transition-colors">
                Insights &amp; Guides
              </Link>
            </li>
          </ul>
        </div>

        <div>
          <h3 className="text-xs font-semibold uppercase tracking-wider text-white mb-3">
            Company
          </h3>
          <ul className="space-y-2 text-xs">
            <li>
              <Link href="/about" className="hover:text-white transition-colors">
                About AlloySphere
              </Link>
            </li>
            <li>
              <Link href="/contact" className="hover:text-white transition-colors">
                Contact &amp; Support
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
          <h3 className="text-xs font-semibold uppercase tracking-wider text-white mb-3">
            Get Started
          </h3>
          <ul className="space-y-2 text-xs">
            <li>
              <Link href="/role-selection" className="hover:text-white transition-colors">
                Join the Ecosystem
              </Link>
            </li>
            <li>
              <Link href="/login" className="hover:text-white transition-colors">
                Sign In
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

      <div className="max-w-7xl mx-auto mt-10 pt-6 border-t border-white/5 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-center sm:text-left">
        <div className="space-y-1">
          <p>
            &copy; {new Date().getFullYear()} {COMPANY.legalName}. All rights reserved.
          </p>
          {(COMPANY.cin || COMPANY.registeredAddress.length > 0) && (
            <p className="text-[11px] text-on-surface-variant/80">
              {COMPANY.cin && <>CIN: {COMPANY.cin}</>}
              {COMPANY.cin && COMPANY.registeredAddress.length > 0 && " · "}
              {COMPANY.registeredAddress.length > 0 && (
                <>Registered office: {COMPANY.registeredAddress.join(", ")}</>
              )}
            </p>
          )}
        </div>
        <p>Built for transparent startup execution.</p>
      </div>
    </footer>
  );
}
