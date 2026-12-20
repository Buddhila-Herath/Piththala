"use client";

/**
 * Last-resort boundary when the root layout itself fails (07 ERR08). The layout, fonts and translation
 * provider are unavailable here, so the message is shown in all three languages.
 */
export default function GlobalError({ error, retry }: { error: unknown; retry: () => void }) {
  const digest =
    typeof error === "object" && error !== null && "digest" in error
      ? String((error as { digest: unknown }).digest)
      : null;
  return (
    <html lang="en">
      <body style={{ fontFamily: "system-ui, sans-serif", margin: "2rem", lineHeight: 1.5 }}>
        <main role="alert">
          <h1>Something went wrong</h1>
          <p lang="si">යමක් වැරදී ඇත</p>
          <p lang="ta">ஏதோ தவறு நடந்துவிட்டது</p>
          {digest && (
            <p>
              Support reference: <code>{digest}</code>
            </p>
          )}
          <button type="button" onClick={() => retry()} style={{ minHeight: 44, padding: "0 1rem" }}>
            Try again · නැවත උත්සාහ කරන්න · மீண்டும் முயற்சிக்கவும்
          </button>
        </main>
      </body>
    </html>
  );
}
