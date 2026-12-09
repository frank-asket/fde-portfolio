import Link from "next/link";
import { AppNav } from "../components/AppUI";

export default function AppsLayout({ children }: { children: React.ReactNode }) {
  return (
    <main>
      <nav className="nav shell">
        <Link className="brand" href="/"><span className="brand-mark">FA</span><span>FRANCK ASKET<span className="brand-sub">ENGINEERING PORTFOLIO</span></span></Link>
        <Link className="nav-cta" href="/#work">← All work</Link>
      </nav>
      <div className="shell"><AppNav />{children}</div>
    </main>
  );
}
