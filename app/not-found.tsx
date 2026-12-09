import Link from "next/link";

export default function NotFound() {
  return (
    <main className="shell case">
      <div className="eyebrow">404</div>
      <h1>Page not found</h1>
      <p className="case-lede">That page does not exist.</p>
      <Link className="button button-dark" href="/">Back home <span>←</span></Link>
    </main>
  );
}
