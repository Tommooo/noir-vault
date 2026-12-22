"use client";
import { useState } from "react";
import Image from "next/image";
import { editions, sizes, gbp, Line } from "./catalog";
const moods = ["Obsidian Studio", "Penthouse Concrete", "Warm Gallery Spot"];
export default function InteractiveWallStudio({
  index,
  choose,
  add,
}: {
  index: number;
  choose: (i: number) => void;
  add: (line: Line) => void;
}) {
  const [size, pick] = useState(0),
    [mood, light] = useState(2);
  const art = editions[index],
    s = sizes[size];
  return (
    <section id="studio">
      <div>
        <div className={"room mood" + mood}>
          <Image
            src="/images/rooms/gallery.png"
            fill
            sizes="(max-width:900px) 100vw, 60vw"
            alt="Dark leather sofa against a gallery wall"
          />
          <div
            className="hung"
            style={{ width: s.w * 0.3 + "%", height: s.h * 0.45 + "%" }}
          >
            <Image fill sizes="24vw" src={art.src} alt={art.alt} />
          </div>
        </div>
        <p className="scale">
          Approximate scale · 240 cm sofa · Artwork shown at {s.w} × {s.h} cm
        </p>
      </div>
      <div className="controls">
        <h2>Wall studio</h2>
        <label className="label" htmlFor="art">
          Edition
        </label>
        <select
          id="art"
          value={index}
          onChange={(e) => choose(Number(e.target.value))}
        >
          {editions.map((a, i) => (
            <option key={a.id} value={i}>
              {a.no} / {a.title}
            </option>
          ))}
        </select>
        <fieldset>
          <legend className="label">Size in cm</legend>
          {sizes.map((f, i) => (
            <button
              key={f.id}
              aria-pressed={size === i}
              onClick={() => pick(i)}
            >
              {f.id.replace("x", " × ")} <small>{gbp(f.price)}</small>
            </button>
          ))}
        </fieldset>
        <fieldset>
          <legend className="label">Lighting</legend>
          {moods.map((m, i) => (
            <button key={m} aria-pressed={mood === i} onClick={() => light(i)}>
              {m}
            </button>
          ))}
        </fieldset>
        <button
          className="cta label"
          onClick={() => add({ artworkId: art.id, size: s.id, quantity: 1 })}
        >
          Add to bag <span>{gbp(s.price)}</span>
        </button>
      </div>
    </section>
  );
}
