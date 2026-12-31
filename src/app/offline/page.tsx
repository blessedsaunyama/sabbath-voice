import Link from "next/link";
import { WifiOff } from "lucide-react";
import { Button } from "@/components/ui/button";

export const metadata = { title: "Offline" };

export default function OfflinePage() {
  return (
    <div className="sv-container flex min-h-[60vh] flex-col items-center justify-center text-center">
      <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-chip text-gold">
        <WifiOff className="h-8 w-8" />
      </div>
      <h1 className="sv-serif mt-6 text-3xl font-bold text-ink">You are offline</h1>
      <p className="mt-3 max-w-md text-muted">
        Sabbath Voice needs a connection to stream sermons and sync your library. Previously visited static assets remain available, and your listening progress is saved on this device until you reconnect.
      </p>
      <Button asChild className="mt-6"><Link href="/">Try again</Link></Button>
    </div>
  );
}
