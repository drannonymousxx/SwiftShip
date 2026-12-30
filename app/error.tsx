"use client";

import Link from "next/link";

import { Button } from "@/components/ui/button";

export default function ErrorBoundary({ reset }: Readonly<{ reset: () => void }>) {
  return (
    <main className="mx-auto max-w-6xl px-6 py-16 sm:px-10">
      <h1 className="text-3xl font-semibold">The workspace could not load</h1>
      <p className="mt-3 text-muted-foreground">Try loading this page again.</p>
      <div className="mt-6 flex flex-wrap items-center gap-4">
        <Button onClick={reset}>Try again</Button>
        <Link href="/" className="underline underline-offset-4">Return to overview</Link>
      </div>
    </main>
  );
}
