import Link from "next/link";
import { Compass } from "lucide-react";
import { EmptyState } from "@/components/common/states";
import { buttonVariants } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="surface-card">
      <EmptyState
        icon={Compass}
        title="Page not found"
        description="The page you're looking for doesn't exist."
        action={
          <Link href="/" className={buttonVariants({ variant: "outline" })}>
            Go to dashboard
          </Link>
        }
      />
    </div>
  );
}
