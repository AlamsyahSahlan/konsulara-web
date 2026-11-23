import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";

export function ErrorState({
  title,
  description,
  onRetry,
}: {
  title: string;
  description: string;
  onRetry?: () => void;
}) {
  return (
    <Alert tone="error" title={title}>
      <p>{description}</p>
      {onRetry ? (
        <Button variant="secondary" onClick={onRetry} className="mt-3">
          Coba lagi
        </Button>
      ) : null}
    </Alert>
  );
}
