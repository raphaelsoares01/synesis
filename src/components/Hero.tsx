"use client";

import Image from "next/image";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import styles from "./Hero.module.css";

const quotes = [
  {
    text: "One must imagine Sisyphus happy.",
    author: "Albert Camus",
  },
  {
    text: "The unexamined life is not worth living.",
    author: "Sócrates",
  },
  {
    text: "It always seems impossible until it's done.",
    author: "Nelson Mandela",
  },
];

const LAST_QUOTE_STORAGE_KEY = "synesis:last-hero-quote";
const WORD_INTERVAL_MS = 95;
const WORD_ANIMATION_MS = 500;
const ZOOM_ANIMATION_MS = 300;

type Quote = (typeof quotes)[number];
type AnimationPhase = "idle" | "typing" | "zooming" | "complete";

function chooseQuote(previousText: string | null): Quote {
  const availableQuotes =
    quotes.length > 1
      ? quotes.filter((quote) => quote.text !== previousText)
      : quotes;

  return availableQuotes[Math.floor(Math.random() * availableQuotes.length)];
}

export default function Hero({
  onIntroComplete,
}: {
  onIntroComplete: () => void;
}) {
  const [quote, setQuote] = useState<Quote | null>(null);
  const [phase, setPhase] = useState<AnimationPhase>("idle");
  const selectedQuote = useRef<Quote | null>(null);
  const quoteTextRef = useRef<HTMLParagraphElement>(null);

  useLayoutEffect(() => {
    const textElement = quoteTextRef.current;
    if (!textElement) return;

    let cancelled = false;

    const fitTextToTwoLines = () => {
      if (cancelled) return;

      const words = Array.from(
        textElement.querySelectorAll<HTMLElement>("span"),
      );
      if (words.length === 0) return;

      textElement.style.removeProperty("font-size");
      const maxFontSize = Number.parseFloat(
        window.getComputedStyle(textElement).fontSize,
      );
      const getLineCount = () =>
        new Set(words.map((word) => word.offsetTop)).size;

      if (getLineCount() <= 2) return;

      let minFontSize = 1;
      let maxFontSizeToTry = maxFontSize;

      for (let attempt = 0; attempt < 14; attempt += 1) {
        const fontSize = (minFontSize + maxFontSizeToTry) / 2;
        textElement.style.fontSize = `${fontSize}px`;

        if (getLineCount() <= 2) {
          minFontSize = fontSize;
        } else {
          maxFontSizeToTry = fontSize;
        }
      }

      textElement.style.fontSize = `${minFontSize}px`;
    };

    fitTextToTwoLines();
    window.addEventListener("resize", fitTextToTwoLines);
    void document.fonts.ready.then(fitTextToTwoLines);

    return () => {
      cancelled = true;
      window.removeEventListener("resize", fitTextToTwoLines);
    };
  }, [quote]);

  useEffect(() => {
    if (!selectedQuote.current) {
      try {
        const previousText = window.localStorage.getItem(LAST_QUOTE_STORAGE_KEY);
        selectedQuote.current = chooseQuote(previousText);
        window.localStorage.setItem(
          LAST_QUOTE_STORAGE_KEY,
          selectedQuote.current.text,
        );
      } catch {
        selectedQuote.current ??= chooseQuote(null);
      }
    }

    const currentQuote = selectedQuote.current;
    setQuote(currentQuote);

    const completeIntro = () => {
      setPhase("complete");
      onIntroComplete();
    };

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      completeIntro();
      return;
    }

    setPhase("typing");

    const wordCount = currentQuote.text.split(/\s+/).length;
    const typingDuration =
      (wordCount - 1) * WORD_INTERVAL_MS + WORD_ANIMATION_MS;
    const zoomTimeout = window.setTimeout(
      () => setPhase("zooming"),
      typingDuration,
    );
    const completeTimeout = window.setTimeout(
      completeIntro,
      typingDuration + ZOOM_ANIMATION_MS,
    );

    return () => {
      window.clearTimeout(zoomTimeout);
      window.clearTimeout(completeTimeout);
    };
  }, [onIntroComplete]);

  const words = quote?.text.split(/\s+/) ?? [];

  return (
    <section
      className={`bg-background relative flex flex-col items-center justify-center ${styles.hero} ${styles[phase]}`}
      aria-label="SYNESIS"
    >
      {quote && (
        <div className={styles.quote}>
          <p
            ref={quoteTextRef}
            className={styles.quoteText}
            aria-label={quote.text}
          >
            {words.map((word, index) => (
              <span
                className={styles.word}
                style={{ animationDelay: `${index * WORD_INTERVAL_MS}ms` }}
                aria-hidden="true"
                key={`${word}-${index}`}
              >
                {word}
              </span>
            ))}
          </p>
          <p className={styles.author}>— {quote.author}</p>
        </div>
      )}

      <Image
        src="/images/clouds/hero/top-right-cloud.png"
        alt=""
        width={1000}
        height={1000}
        className={`${styles.cloud} ${styles.fromRight} ${styles.topRight} absolute top-[-8%] right-[0%] h-auto object-contain`}
      />

      <Image
        src="/images/clouds/hero/top-left-cloud.png"
        alt=""
        width={1000}
        height={1000}
        className={`${styles.cloud} ${styles.fromLeft} ${styles.topLeft} absolute top-[5%] left-[0%] h-auto object-contain`}
      />

      <Image
        src="/images/clouds/hero/bottom-right-cloud.png"
        alt=""
        width={1000}
        height={1000}
        className={`${styles.cloud} ${styles.fromRight} ${styles.bottomRight} absolute right-[0%] bottom-[0%] h-auto object-contain`}
      />

      <Image
        src="/images/clouds/hero/bottom-left-cloud.png"
        alt=""
        width={1000}
        height={1000}
        className={`${styles.cloud} ${styles.fromLeft} ${styles.bottomLeft} absolute bottom-[-10%] left-[-10%] h-auto object-contain`}
      />
    </section>
  );
}
