"use client";

export default function ErrorPage({ retry }: { retry: () => void }) {
  return (
    <main className="wrap page">
      <h1 className="title">Something went wrong</h1>
      <p className="soft">The page could not load.</p>
      <div><button className="button" onClick={retry}>Try again</button></div>
    </main>
  );
}
