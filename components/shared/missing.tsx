import Image from "next/image";
import Link from "next/link";

/** "This page isn't here", on graphite so it works inside light and dark shells. */
export function Missing() {
  return (
    <section className="relative flex w-full flex-1 items-center overflow-hidden bg-graphite text-cloud [--color-white:#f4f4f1]">
      <div className="relative z-10 mx-auto w-full max-w-7xl px-5 pb-20 pt-[22rem] sm:px-8 md:py-40 lg:px-12">
        <h1 className="display max-w-[11ch] text-[clamp(2.7rem,7vw,6rem)]">This page isn&apos;t here</h1>
        <p className="mt-6 max-w-[27rem] text-lg leading-relaxed text-[#b9bdc5]">
          It may have moved, or its owner may have made it private. These two are a good place to start.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link href="/discover" className="inline-flex min-h-12 items-center rounded-lg bg-sunshine px-6 font-semibold text-graphite">
            Browse startups
          </Link>
          <Link
            href="/opportunities"
            className="inline-flex min-h-12 items-center rounded-lg border border-white/35 px-6 font-semibold transition-colors hover:border-white"
          >
            See open roles
          </Link>
        </div>
      </div>
      <Image
        src="/alloy/hero.webp"
        alt=""
        width={900}
        height={900}
        priority
        className="alloy-float absolute left-1/2 top-20 h-auto w-[19rem] -translate-x-1/2 md:left-auto md:right-[-6%] md:top-1/2 md:w-[min(52vw,46rem)] md:-translate-y-1/2 md:translate-x-0"
      />
    </section>
  );
}
