"use client";

import Link from "next/link";
import { Waypoints } from "lucide-react";
import { useEffect, useRef } from "react";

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
    <header className="landing-nav">
      <Link href="/" className="brand swiftship-wordmark"><Waypoints aria-hidden /> SwiftShip</Link>
      <nav className="hero-links" aria-label="Site"><a href="#preview-title">Dashboard preview</a><a href="#workflow">How it works</a></nav>
      <div className="hero-links-right"><Link className="control hero-ghost" href="/data-health">Source data</Link></div>
    </header>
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
