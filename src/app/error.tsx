"use client";

import { Button } from "@/components/ui/button";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="mx-auto max-w-md px-4 py-24 text-center">
      <h1 className="text-2xl font-semibold">This page didn’t load</h1>
      <p className="mt-2 text-slate-600">Check your connection, then try again.</p>
      <Button className="mt-6" onClick={reset}>Try again</Button>
    </div>
  );
}
