import {
  ErrorMessage,
  ErrorPage,
  errorLinkClass,
} from "@/components/ErrorScreen";
import { Button } from "@/components/ui/button";
import { Compass } from "lucide-react";
import Link from "next/link";

export default function NotFound() {
  return (
    <ErrorPage>
      <ErrorMessage
        icon={Compass}
        label="404"
        title="Page not found"
        description="The address may be mistyped, or the page has moved."
        actions={
          <>
            <Button asChild>
              <Link href="/">Back to home</Link>
            </Button>
            <Link href="/projects" className={errorLinkClass}>
              Browse projects
            </Link>
          </>
        }
      />
    </ErrorPage>
  );
}
