export default function PendingPage() {
  return (
    <main className="mx-auto max-w-md p-8 text-center">
      <h1 className="text-2xl font-bold">Your trial is awaiting approval</h1>
      <p className="mt-3 text-sm text-muted-foreground">It opens as soon as our team approves it, or automatically within 15 minutes.</p>
      <a href="/dashboard" className="mt-6 inline-block rounded-lg bg-primary px-4 py-2 text-sm text-primary-foreground">Check again</a>
    </main>
  );
}
