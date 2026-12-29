import Link from "next/link";
import { Header } from "@/components/ui";

export default function NotFound() {
  return (
    <>
      <Header />
      <main className="wrap page">
        <h1 className="title">Page not found</h1>
        <p className="soft">This page does not exist. <Link href="/animals" style={{ textDecoration: "underline" }}>Browse pets</Link></p>
      </main>
    </>
  );
}
