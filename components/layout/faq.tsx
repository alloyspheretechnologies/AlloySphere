/** Native disclosure list: works without JavaScript and is searchable on the page. */
export function Faq({ items }: { items: { question: string; answer: string }[] }) {
  return (
    <div className="mt-6 border-b border-white/20">
      {items.map((item) => (
        <details key={item.question} className="group border-t border-white/20">
          <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-6 py-4 text-lg font-semibold [&::-webkit-details-marker]:hidden">
            {item.question}
            <span aria-hidden="true" className="material-symbols-outlined shrink-0 transition-transform duration-200 group-open:rotate-45">
              add
            </span>
          </summary>
          <p className="max-w-[46rem] pb-6 leading-relaxed text-on-surface-variant">{item.answer}</p>
        </details>
      ))}
    </div>
  );
}
