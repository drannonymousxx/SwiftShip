import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, Boxes, Database, ScanSearch, Send } from "lucide-react";

import { NebulaHero } from "@/components/nebula-hero";

const stages = [
  { icon: Database, title: "Ingest", text: "Bring in ERP orders, tracking events and billing records. Inspect duplicates and quarantined records." },
  { icon: Boxes, title: "Reconcile", text: "Match the three sources and quantify exposure under the demo policies." },
  { icon: ScanSearch, title: "Investigate", text: "Trace every finding back to the order, events and invoices behind it." },
  { icon: Send, title: "Act", text: "Review grounded carrier disputes and customer updates before sharing." },
];

export default function Home() {
  return <main className="landing">
    <NebulaHero />
    <section className="landing-section preview" aria-labelledby="preview-title">
      <div><h2 id="preview-title">From exposure to evidence</h2><p>Open the demo to see the calculated exposure, prioritized exceptions and underlying records.</p></div>
      <Link className="control" href="/overview">Explore live overview <ArrowUpRight aria-hidden /></Link>
      <figure className="dashboard-preview">
        <Link href="/overview" aria-label="Open the live overview">
          <Image unoptimized src="/control-tower-preview.webp" alt="SwiftShip overview showing financial KPIs, carrier exposure and SLA performance" width={1200} height={750} sizes="(max-width: 1168px) calc(100vw - 48px), 1120px" />
        </Link>
        <figcaption>Demonstration preview from the synthetic baseline.</figcaption>
      </figure>
    </section>
    <section className="landing-section" id="workflow">
      <h2>How the Control Tower works</h2>
      <ol className="workflow-grid">{stages.map(({ icon: Icon, title, text }) => <li key={title}><Icon aria-hidden /><h3>{title}</h3><p>{text}</p></li>)}</ol>
    </section>
    <footer className="landing-section landing-footer"><div><strong>SwiftShip Control Tower</strong><p>Synthetic logistics demonstration</p></div><Link className="control solid" href="/overview">Open Control Tower <ArrowUpRight aria-hidden /></Link></footer>
  </main>;
}
