import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto max-w-6xl px-6 py-16 sm:px-10">
      <h1 className="text-3xl font-semibold">Page unavailable</h1>
      <Link href="/" className="mt-4 inline-block underline underline-offset-4">Return home</Link>
    </main>
  );
}
