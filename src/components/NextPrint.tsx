"use client";

import { useState, type FormEvent } from "react";

/** One email when there is another print. Only on the page once the shop's email is set up. */
export default function NextPrint() {
  const [state, setState] = useState<"idle" | "busy" | "done">("idle");
  const [error, setError] = useState("");

  async function join(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const email = new FormData(event.currentTarget).get("email");
    setState("busy");
    setError("");
    try {
      const response = await fetch("/api/next-print", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
        signal: AbortSignal.timeout(15_000),
      });
      if (response.ok) {
        setState("done");
        return;
      }
      setError(((await response.json()) as { error?: string }).error ?? "That didn’t go through. Try again in a minute.");
    } catch {
      setError("That didn’t go through. Try again in a minute.");
    }
    setState("idle");
  }

  return (
    <section aria-labelledby="next-print">
      <h2 id="next-print">Hear about the next print</h2>
      {state === "done" ? (
        <p role="status">Done. You’ll get one email when it’s out.</p>
      ) : (
        <form className="form" onSubmit={join}>
          <p>One email when it’s out, and nothing else.</p>
          <label className="field">
            Your email
            <input name="email" type="email" required autoComplete="email" spellCheck={false} />
          </label>
          {error ? (
            <p role="alert" className="alert">
              {error}
            </p>
          ) : null}
          <button type="submit" className="cta" disabled={state === "busy"}>
            {state === "busy" ? "Sending…" : "Tell me"}
          </button>
        </form>
      )}
    </section>
  );
}
