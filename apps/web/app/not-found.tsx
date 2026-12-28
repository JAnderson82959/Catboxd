import Link from "next/link";
import { Header } from "@/components/ui";

export default function NotFound() {
  return (
    <>
      <Header />
      <main className="wrap page">
        <h1 className="title">Nobody here</h1>
        <p className="soft">This page does not exist, or it is hiding under the sofa. <Link href="/animals" style={{ textDecoration: "underline" }}>Browse animals</Link></p>
      </main>
    </>
  );
}
