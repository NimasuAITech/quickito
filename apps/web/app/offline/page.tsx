export const metadata = {
  title: "Offline",
};

export default function OfflinePage() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-background px-6">
      <div className="text-center max-w-sm">
        <div className="w-14 h-14 mx-auto mb-4 rounded-2xl bg-primary/10 flex items-center justify-center text-primary font-bold text-xl">
          L
        </div>
        <h1 className="text-lg font-semibold text-foreground">You&apos;re offline</h1>
        <p className="text-sm text-muted-foreground mt-2">
          Learnity needs a connection to load your latest data. Check your network
          and try again.
        </p>
      </div>
    </div>
  );
}

