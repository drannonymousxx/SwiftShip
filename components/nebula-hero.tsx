"use client";

import Link from "next/link";
import { ArrowUpRight, Waypoints } from "lucide-react";
import { useEffect, useRef } from "react";

export function NebulaHero() {
  const stage = useRef<HTMLElement>(null);
  const video = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const backdrop = video.current;
    function play() {
      if (motion.matches || document.hidden) backdrop?.pause();
      else void backdrop?.play().catch(() => {});
    }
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
    play();
    motion.addEventListener("change", play);
    document.addEventListener("visibilitychange", play);
    backdrop?.addEventListener("canplay", play);
    return () => {
      mounted = false;
      window.clearTimeout(fallback);
      cancelAnimationFrame(first);
      cancelAnimationFrame(second);
      motion.removeEventListener("change", play);
      document.removeEventListener("visibilitychange", play);
      backdrop?.removeEventListener("canplay", play);
    };
  }, []);

  return <section ref={stage} className="hero-stage" data-intro="waiting" aria-labelledby="hero-title">
    <video ref={video} className="nebula-video" poster="/swiftship-orbit.webp" muted loop playsInline preload="metadata" aria-hidden="true">
      <source src="/swiftship-nebula.mp4" type="video/mp4" />
    </video>
    <header className="landing-nav">
      <Link href="/" className="brand"><Waypoints aria-hidden /> SwiftShip</Link>
      <nav className="hero-links" aria-label="Site"><a href="#preview-title">Overview</a><a href="#workflow">Workflow</a></nav>
      <div className="hero-links-right"><Link className="control hero-ghost" href="/data-health">Source data</Link><Link className="control solid" href="/overview">Open Control Tower</Link></div>
    </header>
    <div className="hero-copy">
      <a className="hero-pill" href="#preview-title">Synthetic demo <ArrowUpRight aria-hidden /></a>
      <h1 id="hero-title"><span><b>See where revenue slips.</b></span><span><b>Know what to do next.</b></span></h1>
      <p>Find financial exposure across orders, tracking and billing.</p>
      <div className="hero-actions">
        <a className="control hero-ghost hero-action" href="#workflow">See workflow</a>
        <Link className="control solid hero-action" href="/overview">Open Control Tower</Link>
      </div>
    </div>
  </section>;
}
