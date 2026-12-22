"use client";
import { useRef, useState, useEffect } from "react";
import Image from "next/image";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { Plus, X } from "lucide-react";
import { editions } from "./catalog";
export default function PinnedGalleryShowcase({
  choose,
}: {
  choose: (i: number) => void;
}) {
  const root = useRef<HTMLElement>(null),
    rail = useRef<HTMLDivElement>(null),
    modal = useRef<HTMLDialogElement>(null);
  const [index, set] = useState(0),
    art = editions[index];
  useEffect(() => {
    gsap.registerPlugin(ScrollTrigger);
    const mm = gsap.matchMedia(),
      row = rail.current!,
      section = root.current!;
    mm.add(
      "(min-width: 900px) and (min-height: 640px) and (pointer:fine) and (prefers-reduced-motion:no-preference)",
      () => {
        const distance = () => row.scrollWidth - section.clientWidth;
        const animation = gsap.to(row, {
          x: () => -distance(),
          ease: "none",
          scrollTrigger: {
            trigger: section,
            start: "top top",
            end: () => "+=" + distance(),
            pin: true,
            scrub: true,
            invalidateOnRefresh: true,
          },
        });
        gsap.fromTo(
          row.children,
          { opacity: 0.2, y: 36 },
          {
            opacity: 1,
            y: 0,
            stagger: 0.075,
            scrollTrigger: { trigger: section, start: "top 82%", once: true },
          },
        );
        function focus(event: FocusEvent) {
          const card = event.target as HTMLElement;
          if (card.matches(":focus-visible")) {
            const trigger = animation.scrollTrigger!;
            section.scrollLeft = 0;
            window.scrollTo({
              top:
                trigger.start +
                Math.min(
                  distance(),
                  Math.max(0, card.offsetLeft - section.clientWidth * 0.25),
                ),
              behavior: "instant",
            });
          }
        }
        row.addEventListener("focusin", focus);
        return () => row.removeEventListener("focusin", focus);
      },
    );
    return () => mm.revert();
  }, []);
  return (
    <section id="editions" ref={root}>
      <div className="sectionTop">
        <h2>The editions</h2>
        <span className="label">01 — 06 &nbsp; / &nbsp; From £139</span>
      </div>
      <div className="rail" ref={rail}>
        {editions.map((a, i) => (
          <button
            key={a.id}
            className="card"
            aria-haspopup="dialog"
            onClick={() => {
              set(i);
              modal.current!.showModal();
            }}
            onPointerMove={(e) => {
              if (e.pointerType !== "mouse") return;
              const el = e.currentTarget,
                b = el.getBoundingClientRect();
              const x = (e.clientX - b.left) / b.width,
                y = (e.clientY - b.top) / b.height;
              el.style.setProperty("--ry", (x - 0.5) * 18 + "deg");
              el.style.setProperty("--rx", (0.5 - y) * 12 + "deg");
              el.style.setProperty("--lit", x * 100 + "%");
            }}
            onPointerLeave={(e) => e.currentTarget.removeAttribute("style")}
          >
            <span className="print">
              <Image
                fill
                sizes="(max-width:760px) 85vw, 36vw"
                src={a.src}
                alt={a.alt}
              />
            </span>
            <span className="caption">
              <em className="label">{a.no}</em>
              {a.title}
              <Plus size={18} />
            </span>
            <span className="label">Quick view</span>
          </button>
        ))}
      </div>
      <dialog
        className="view"
        data-lenis-prevent
        ref={modal}
        aria-label="Edition quick view"
      >
        <button
          className="exit"
          aria-label="Close"
          onClick={() => modal.current!.close()}
        >
          <X />
        </button>
        <Image width={600} height={900} src={art.src} alt={art.alt} />
        <div>
          <p className="kicker label">Edition {art.no} / 06</p>
          <h2>{art.title}</h2>
          <p>Five sizes · £139 – £249</p>
          <a
            className="cta label"
            href="#studio"
            onClick={() => {
              choose(index);
              modal.current!.close();
            }}
          >
            See on wall
          </a>
        </div>
      </dialog>
    </section>
  );
}
