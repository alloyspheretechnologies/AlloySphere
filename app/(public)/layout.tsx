import { PublicNavbar, PublicFooter } from "@/components/layout/public-shell";

export default function PublicLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-graphite flex flex-col">
      <PublicNavbar />
      <main className="theme-cloud flex-1 w-full pt-24 pb-20 px-4 sm:px-6 lg:px-8">
        {children}
      </main>
      <PublicFooter />
    </div>
  );
}
