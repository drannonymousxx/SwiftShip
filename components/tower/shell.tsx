"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Database, LayoutDashboard, ListFilter, PanelLeft, Plus, Waypoints } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { bootstrap } from "./shared";

const links = [
  { href: "/overview", title: "Overview", icon: LayoutDashboard },
  { href: "/exceptions", title: "Exceptions", icon: ListFilter },
  { href: "/data-health", title: "Data Health", icon: Database },
];

export function TowerShell({ children }: { children: ReactNode }) {
  const path = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const [attempt, retry] = useState(0);
  const [session, setSession] = useState({ ready: false, error: "" });
  useEffect(() => {
    let active = true;
    bootstrap().then(() => { if (active) setSession({ ready: true, error: "" }); }, (error: Error) => {
      if (active) setSession({ ready: false, error: error.message });
    });
    return () => { active = false; };
  }, [attempt]);
  const current = links.find(({ href }) => path.startsWith(href));
  return <div className="tower-shell" data-collapsed={collapsed}>
    <a className="skip" href="#workspace">Skip to workspace</a>
    <aside className="tower-side">
      <Link className="brand" href="/" aria-label="SwiftShip home"><Waypoints aria-hidden /><span>SwiftShip</span></Link>
      <Link className="control sidebar-action" href="/exceptions" aria-label="Investigate issues"><Plus size={16} aria-hidden /><span>Investigate issues</span></Link>
      <nav aria-label="Control Tower">{links.map(({ href, title, icon: Icon }) =>
        <Link key={href} href={href} aria-current={current?.href === href ? "page" : undefined} aria-label={title}><Icon aria-hidden /><span>{title}</span></Link>)}</nav>
      <p className="side-note">Synthetic demo</p>
    </aside>
    <div className="tower-frame">
      <header className="tower-header"><button className="icon-control" aria-label={collapsed ? "Expand navigation" : "Collapse navigation"} aria-expanded={!collapsed} onClick={() => setCollapsed(!collapsed)}><PanelLeft aria-hidden /></button><span>{current?.title}</span><span className="header-note">Control Tower</span></header>
      <main id="workspace" className="tower-main">{session.ready ? children : session.error ?
        <section className="state" role="alert"><h1>Demo unavailable</h1><p>{session.error}</p><button className="control" onClick={() => { setSession({ ready:false,error:"" }); retry(attempt + 1); }}>Retry</button></section> :
        <section className="state" role="status"><h1>Preparing your demo</h1><p>Opening a scoped session and checking the source data.</p></section>}</main>
    </div>
  </div>;
}
