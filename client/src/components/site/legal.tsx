export function Legal({ title, intro, sections }: { title: string; intro: string; sections: [string, string][] }) {
  return (
    <article className="wrap max-w-3xl py-16">
      <h1 className="title-page">{title}</h1>
      <p className="mt-5 text-lg text-soft">{intro}</p>
      {sections.map(([heading, text]) => (
        <section key={heading} className="mt-9">
          <h2 className="text-2xl">{heading}</h2>
          <p className="mt-2">{text}</p>
        </section>
      ))}
    </article>
  );
}
