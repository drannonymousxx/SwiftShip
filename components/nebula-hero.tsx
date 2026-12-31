"use client";

import Link from "next/link";
import { Menu, Waypoints, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";

const navigation = [
  { label: "Dashboard", href: "#preview-title" },
  { label: "How it works", href: "#workflow" },
  { label: "Mobile", href: "#mobile-workspace-title" },
  { label: "For teams", href: "#customer-roles-title" },
  { label: "FAQs", href: "#faq-title" },
];

export function LandingNav() {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState("");
  const [scrolled, setScrolled] = useState(false);
  const [showNavCta, setShowNavCta] = useState(false);
  const header = useRef<HTMLElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const links = useRef<HTMLElement>(null);

  useEffect(() => {
    const sectionTargets = navigation.flatMap(({ href }) => {
      const section = document.querySelector(href)?.closest("section");
      return section ? [{ href, section }] : [];
    });
    const hero = document.querySelector(".hero-stage");
    const choices = new Map<Element, string>(sectionTargets.map(({ href, section }) => [section, href]));
    if (hero) choices.set(hero, "");
    const sectionObserver = new IntersectionObserver(entries => {
      const visible = entries.filter(entry => entry.isIntersecting);
      const entry = visible[0];
      if (entry) setActive(choices.get(entry.target) ?? "");
    }, { rootMargin: "-80px 0px -65% 0px" });
    choices.forEach((_, section) => sectionObserver.observe(section));
    const pageActions = document.querySelectorAll(".hero-action, .landing-footer-top .control");
    const visibleActions = new Set<Element>();
    const actionObserver = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (entry.isIntersecting) visibleActions.add(entry.target);
        else visibleActions.delete(entry.target);
      }
      setShowNavCta(visibleActions.size === 0);
    }, { rootMargin: "-70px 0px 0px 0px" });
    pageActions.forEach(action => actionObserver.observe(action));

    const updateScrolled = () => setScrolled(window.scrollY > 24);
    updateScrolled();
    window.addEventListener("scroll", updateScrolled, { passive: true });
    return () => {
      sectionObserver.disconnect();
      actionObserver.disconnect();
      window.removeEventListener("scroll", updateScrolled);
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    links.current?.querySelector("a")?.focus();
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
        toggle.current?.focus();
      }
    }
    function onPointer(event: PointerEvent) {
      if (event.target instanceof Node && !header.current?.contains(event.target)) setOpen(false);
    }
    const desktop = window.matchMedia("(min-width: 961px)");
    const onResize = () => { if (desktop.matches) setOpen(false); };
    window.addEventListener("keydown", onKey);
    window.addEventListener("pointerdown", onPointer);
    desktop.addEventListener("change", onResize);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("pointerdown", onPointer);
      desktop.removeEventListener("change", onResize);
    };
  }, [open]);

  return <header ref={header} className="landing-nav" data-scrolled={scrolled} data-open={open} data-cta-visible={showNavCta}>
    <div className="landing-nav-inner">
      <Link href="/" className="brand swiftship-wordmark" aria-label="SwiftShip home" onClick={() => setOpen(false)}><Waypoints aria-hidden /> SwiftShip</Link>
      <nav ref={links} className="hero-links" id="landing-menu" aria-label="Site">
        {navigation.map(({ label, href }) => <a key={href} href={href} aria-current={active === href ? "location" : undefined} onClick={() => setOpen(false)}>{label}</a>)}
        <Link className="landing-source-link" href="/data-health" onClick={() => setOpen(false)}>Source data</Link>
      </nav>
      <div className="hero-links-right">
        <Link className="control solid landing-nav-cta" href="/overview" aria-label="Open Control Tower" onClick={() => setOpen(false)}><span className="nav-cta-desktop">Open Control Tower</span><span className="nav-cta-mobile">Open demo</span></Link>
        <button ref={toggle} className="control landing-menu-toggle" type="button" aria-label={open ? "Close menu" : "Open menu"} aria-expanded={open} aria-controls="landing-menu" onClick={() => setOpen(value => !value)}>{open ? <X aria-hidden /> : <Menu aria-hidden />}</button>
      </div>
    </div>
  </header>;
}
export function NebulaHero() {
  const stage = useRef<HTMLElement>(null);
  const video = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let mounted = true;
    let first = 0;
    let second = 0;
    function start() {
      if (!mounted || first || motion.matches) return;
      first = requestAnimationFrame(() => {
        second = requestAnimationFrame(() => stage.current?.setAttribute("data-intro", "play"));
      });
    }
    const fallback = window.setTimeout(start, 700);
    void document.fonts.ready.then(start);
    return () => {
      mounted = false;
      window.clearTimeout(fallback);
      cancelAnimationFrame(first);
      cancelAnimationFrame(second);
    };
  }, []);

  useEffect(() => {
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const element = video.current;
    if (!element) return;
    const backdrop = element;
    let visible = false;
    function updatePlayback() {
      if (motion.matches || document.hidden || !visible) {
        backdrop.pause();
        return;
      }
      if (!backdrop.hasAttribute("src")) backdrop.src = "/swiftship-nebula.mp4";
      void backdrop.play().catch(() => {});
    }
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry?.isIntersecting ?? false;
      updatePlayback();
    });
    observer.observe(backdrop);
    motion.addEventListener("change", updatePlayback);
    document.addEventListener("visibilitychange", updatePlayback);
    return () => {
      observer.disconnect();
      motion.removeEventListener("change", updatePlayback);
      document.removeEventListener("visibilitychange", updatePlayback);
    };
  }, []);

  return <section ref={stage} className="hero-stage" data-intro="waiting" aria-labelledby="hero-title">
    <video ref={video} className="nebula-video" poster="/swiftship-orbit.webp" muted loop playsInline preload="none" aria-hidden="true" />
    <div className="hero-copy">
      <span className="hero-pill">Synthetic demo</span>
      <h1 id="hero-title"><span><b>See where revenue slips.</b></span><span><b>Know what to do next.</b></span></h1>
      <p>Find financial exposure across orders, tracking and billing.</p>
      <div className="hero-actions">
        <Link className="control solid hero-action orbit-control" href="/overview">Open Control Tower</Link>
      </div>
    </div>
  </section>;
}
