import { expect, it } from "vitest";
import { toFulfilmentCsv } from "@/lib/fulfilment-csv";
import { createLimiter, looksLikeEmail } from "@/lib/rate-limit";

const from = (address: string, typed = "1.1.1.1") =>
  new Request("https://shop.test/", { headers: { "cf-connecting-ip": address, "x-forwarded-for": `${typed}, 10.0.0.1` } });

it("stops one visitor after their tries, whatever address they claim", () => {
  const tooMany = createLimiter({ tries: 3, everyone: 100, minutes: 10 });
  const tries = [1, 2, 3, 4].map((n) => tooMany(from("8.8.8.8", `9.9.9.${n}`), "", 0));
  expect(tries).toEqual([false, false, false, true]);
  expect(tooMany(from("8.8.4.4"), "", 0)).toBe(false);
});

it("without our host's own header, trusts only the end of the forwarding list", () => {
  const tooMany = createLimiter({ tries: 1, everyone: 100, minutes: 10 });
  const typed = (n: number) => new Request("https://shop.test/", { headers: { "x-forwarded-for": `9.9.9.${n}, 8.8.8.8` } });
  expect([tooMany(typed(1)), tooMany(typed(2))]).toEqual([false, true]);
});

it("doesn't let one visitor lock out everybody else", () => {
  const tooMany = createLimiter({ tries: 3, everyone: 10, minutes: 10 });
  for (let n = 0; n < 200; n += 1) tooMany(from("8.8.8.8"), "", 0);
  expect(tooMany(from("8.8.4.4"), "", 0)).toBe(false);
});

it("stops many addresses sharing out guesses about one email", () => {
  const tooMany = createLimiter({ tries: 1, everyone: 1000, minutes: 10 });
  const tries = [1, 2, 3, 4, 5, 6].map((n) => tooMany(from(`8.8.8.${n}`), "sam@example.com", 0));
  expect(tries).toEqual([false, false, false, false, false, true]);
});

it("doesn't let one visitor lock a buyer out by typing their email", () => {
  const tooMany = createLimiter({ tries: 3, everyone: 1000, minutes: 10 });
  for (let n = 0; n < 50; n += 1) tooMany(from("6.6.6.6"), "sam@example.com", 0);
  expect(tooMany(from("8.8.8.8"), "sam@example.com", 0)).toBe(false);
});

it("refuses emails that are far too long or not emails", () => {
  expect(["sam@example.com", "sam@example", "@", `${"a".repeat(250)}@b.co`].map(looksLikeEmail)).toEqual([true, false, false, false]);
});

it("holds the shared limit even after thousands of addresses, and lets go once the time is up", () => {
  const tooMany = createLimiter({ tries: 3, everyone: 6000, minutes: 10 });
  let refused = 0;
  for (let n = 0; n < 7000; n += 1) if (tooMany(from(`visitor-${n}`), "", 0)) refused += 1;
  expect(refused).toBe(1000);
  expect(tooMany(from("late"), "", 10 * 60_000)).toBe(false);
});

it("never lets a buyer's name or address run as a formula in the framer's spreadsheet", () => {
  const csv = toFulfilmentCsv({
    id: "NV-100001", demo: false, createdAt: "2027-02-01T10:00:00.000Z", goodsPence: 5900, shippingPence: 0, totalPence: 5900,
    customer: { name: '=HYPERLINK("http://bad.test","Sam")', email: "@sum", phone: "+447700900123", line1: " -1+1", line2: "\t=1", city: "Leeds", postcode: "LS1 4AB", country: "GB" },
    lines: [{ slug: "millionaire-loading", sizeId: "a4", finishId: "matte-black", name: "Millionaire Loading", sizeLabel: "A4", finishLabel: "Matte black", widthMm: 210, heightMm: 297, quantity: 1, unitPence: 5900, linePence: 5900 }],
  });
  expect(csv).toContain(`"'=HYPERLINK(""http://bad.test"",""Sam"")"`);
  for (const safe of [`"'@sum"`, `"'+447700900123"`, `"' -1+1"`, `"'\t=1"`, `"Leeds"`, `"59.00"`]) expect(csv).toContain(safe);
  expect(csv).not.toMatch(/"\s*[=+\-@]/);
});
