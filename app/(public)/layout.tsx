import { PublicNavbar, PublicFooter } from "@/components/layout/public-shell";

export default function PublicLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-graphite flex flex-col">
      <PublicNavbar />
      <main className="theme-cloud flex-1 w-full pt-24 pb-20 px-5 sm:px-8 lg:px-12">
        {children}
      </main>
      <PublicFooter />
    </div>
  );
}
