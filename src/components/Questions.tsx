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
        {DELIVERY_TIME}, framing included. Delivery is tracked and free to the UK mainland. We email the tracking when it
        leaves the workshop.
      </>
    ),
  },
  {
    q: "Is the glass really broken?",
    a: <>No. The bullet and the cracks are part of the print. The front is clear acrylic and arrives whole.</>,
  },
  {
    q: "What if I change my mind?",
    a: (
      <>
        You have {RETURN_DAYS} days from delivery to cancel, for any reason. You pay the return postage and we refund the
        full price. <Link href="/returns">How returns work</Link>
      </>
    ),
  },
  {
    q: "Which size should I get?",
    a: (
      <>
        Go Large for a sofa, a bed or a bare wall. It’s about {framed("50x70")} with the frame. The Small A4 is about{" "}
        {framed("a4")}, right for a desk, a shelf or a narrow wall.
      </>
    ),
  },
  {
    q: "Is it ready to hang?",
    a: (
      <>
        Yes. It arrives framed. You need a hook that suits your wall. <Link href="/hanging">How to hang it</Link>
      </>
    ),
  },
  {
    q: "What if it arrives damaged?",
    a: (
      <>
        Send a photo to <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>. We’ll repair, replace or refund it.
      </>
    ),
  },
  {
    q: "How do I pay?",
    a: (
      <>
        Card, Apple Pay or Google Pay. Stripe takes the payment, so we never see your card number.
      </>
    ),
  },
  {
    q: "Is it a real banknote?",
    a: <>No. It’s original artwork, engraved in the style of one. It doesn’t copy any banknote.</>,
  },
];

export default function Questions() {
  return (
    <section id="questions" className={styles.questions} aria-labelledby="questions-title" data-testid="questions">
      <h2 id="questions-title" className="cut">
        Straight answers
      </h2>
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
