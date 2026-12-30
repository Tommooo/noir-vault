import Link from "next/link";
import type { ReactNode } from "react";
import { CONTACT_EMAIL, DELIVERY_TIME, RETURN_DAYS } from "@/lib/site";
import { getSize, overallMm, type SizeId } from "@/lib/sizes";
import styles from "./Questions.module.css";

function framed(id: SizeId) {
  const { widthMm, heightMm } = overallMm(getSize(id));
  return `${widthMm / 10} × ${heightMm / 10} cm`;
}

const QUESTIONS: Array<{ q: string; a: ReactNode }> = [
  {
    q: "When will it arrive?",
    a: (
      <>
        Allow {DELIVERY_TIME}. That covers framing and tracked delivery, which is free to UK mainland addresses. We’ll
        email your tracking details when it leaves the workshop.
      </>
    ),
  },
  {
    q: "What if I change my mind?",
    a: (
      <>
        You have {RETURN_DAYS} days from delivery to cancel for any reason. You pay the return postage and we refund the
        full price. <Link href="/returns">How returns work</Link>
      </>
    ),
  },
  {
    q: "Which size should I get?",
    a: (
      <>
        With its frame, the Large is about {framed("50x70")}, big enough to hang alone over a sofa or a desk. The Small A4
        is about {framed("a4")} and suits a shelf or a narrow wall.
      </>
    ),
  },
  {
    q: "Is it ready to hang?",
    a: <>Yes. It arrives in its black wood frame, behind clear acrylic.</>,
  },
  {
    q: "Does it light up?",
    a: <>No. The glow is printed, so there are no wires or batteries. A lamp above it makes the white edge stand out.</>,
  },
  {
    q: "Is that real money, or a real gun?",
    a: (
      <>
        Neither. It’s a printed picture. We designed the notes ourselves, and each one says it has no cash value. The gun is
        a 3D model we made for the artwork.
      </>
    ),
  },
  {
    q: "Is it flat, or a box with things inside?",
    a: <>It’s a flat print on paper. We built the scene in 3D before printing it, which is why it looks so deep.</>,
  },
  {
    q: "What if it arrives damaged?",
    a: (
      <>
        Email a photo to <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a> and we’ll repair, replace, or refund it.
      </>
    ),
  },
  {
    q: "How do I pay?",
    a: (
      <>
        By card, or with Apple Pay or Google Pay if your device has it. Stripe takes the payment, so we never see your card
        number.
      </>
    ),
  },
];

export default function Questions() {
  return (
    <section id="questions" className={`${styles.questions} night`} aria-labelledby="questions-title" data-testid="questions">
      <h2 id="questions-title">Before you buy</h2>
      <div className={styles.list}>
        {QUESTIONS.map(({ q, a }, index) => (
          <details key={q} open={index === 0}>
            <summary>
              <h3>{q}</h3>
              <span className={styles.mark} aria-hidden="true" />
            </summary>
            <p>{a}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
