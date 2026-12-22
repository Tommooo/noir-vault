"use client";
import dynamic from "next/dynamic";
import Image from "next/image";
import { Component, useEffect, useRef, useState, type ReactNode } from "react";
import { motion, useSpring } from "framer-motion";
import { ArrowDownRight } from "lucide-react";
import gsap from "gsap";
import { editions } from "./catalog";
const Frame = dynamic(() => import("./Frame"), { ssr: false });
class Guard extends Component<{ children: ReactNode; fail: () => void }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch() {
    this.props.fail();
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}
export default function HeroVault3D() {
  const root = useRef<HTMLElement>(null),
    point = useRef({ x: 0, y: 0 });
  const [gpu, enable] = useState(false),
    [ready, setReady] = useState(false),
    [active, activate] = useState(true);
  const x = useSpring(0),
    y = useSpring(0);
  useEffect(() => {
    const el = root.current!;
    const mm = gsap.matchMedia();
    mm.add("(prefers-reduced-motion: no-preference)", () => {
      gsap.fromTo(
        el.querySelectorAll("h1 span"),
        { yPercent: 105 },
        {
          yPercent: 0,
          stagger: 0.08,
          duration: 0.88,
          delay: 0.77,
          ease: "power4.out",
        },
      );
      try {
        const gl = document
          .createElement("canvas")
          .getContext("webgl2", { failIfMajorPerformanceCaveat: true });
        if (gl) {
          gl.getExtension("WEBGL_lose_context")?.loseContext();
          // This host has no GPU. Software WebGL still draws the framed edition; a missing context keeps the CSS print.
          enable(true);
        }
      } catch {}
      return () => {
        enable(false);
        setReady(false);
        x.set(0);
        y.set(0);
      };
    });
    const observer = new IntersectionObserver(([entry]) =>
      activate(entry.isIntersecting),
    );
    observer.observe(el);
    return () => {
      observer.disconnect();
      mm.revert();
    };
  }, [x, y]);
  function move(a: number, b: number) {
    point.current = { x: a, y: b };
    root.current!.style.setProperty("--rx", -b * 5 + "deg");
    root.current!.style.setProperty("--ry", a * 9 + "deg");
    root.current!.style.setProperty("--lit", 50 + a * 32 + "%");
  }
  return (
    <section
      id="top"
      ref={root}
      onPointerMove={(e) => {
        if (e.pointerType !== "mouse") return;
        const r = e.currentTarget.getBoundingClientRect();
        move(
          ((e.clientX - r.left) / r.width) * 2 - 1,
          ((e.clientY - r.top) / r.height) * 2 - 1,
        );
      }}
      onPointerLeave={() => move(0, 0)}
    >
      <div className="intro">
        <p className="label kicker">Framed art &nbsp; / &nbsp; Collection 01</p>
        <h1 aria-label="Noir Vault">
          <b>
            <span>Noir</span>
          </b>
          <b>
            <span>Vault</span>
          </b>
        </h1>
        <motion.a
          className="cta label"
          href="#editions"
          style={{ x, y }}
          onPointerMove={(e) => {
            if (
              e.pointerType !== "mouse" ||
              matchMedia("(prefers-reduced-motion: reduce)").matches
            )
              return;
            const r = e.currentTarget.getBoundingClientRect();
            x.set((e.clientX - r.left - r.width / 2) * 0.13);
            y.set((e.clientY - r.top - r.height / 2) * 0.22);
          }}
          onPointerLeave={() => {
            x.set(0);
            y.set(0);
          }}
        >
          Explore editions <ArrowDownRight size={18} />
        </motion.a>
      </div>
      <figure className="stage">
        <div className="model">
          <div className="print fallback" style={{ opacity: ready ? 0 : 1 }}>
            <Image
              fill
              priority
              sizes="(max-width:760px) 65vw, 38vw"
              src={editions[0].src}
              alt={editions[0].alt}
            />
          </div>
          {gpu && (
            <Guard fail={() => setReady(false)}>
              <Frame point={point} active={active} ready={setReady} />
            </Guard>
          )}
        </div>
        <figcaption className="label">
          <em>01 / 06</em> Millionaire Loading
        </figcaption>
      </figure>
    </section>
  );
}
