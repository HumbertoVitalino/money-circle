"use client";

// BlockErrorBoundary (intent 261206, U4; F4.2, NFR3.32, R1 "Erro"): each block of the panel loads
// on its own, and one that fails shows its own notice in place ("Não foi possível carregar os
// gastos.") with [Tentar de novo], while the other blocks go on. A server block that throws while
// rendering reaches the boundary through React; a block whose read answers a failure renders
// BlockError itself. [Tentar de novo] reads the page again on the server (router.refresh()), and
// the boundary clears its error in the same transition, so the block renders anew.
import { useRouter } from "next/navigation";
import { Component, type ReactNode, useTransition } from "react";
import { Button } from "@/ui-kit/Button/Button";

export interface BlockErrorProps {
  /** "Não foi possível carregar o saldo." */
  message: string;
  /** The code of the request, for support (NFR7.20); never a value. */
  detail?: string;
  /** Called after the page is read again (the boundary clears its error). */
  onRetried?: () => void;
  testId?: string;
}

/** The notice of a block that failed, with [Tentar de novo] (router.refresh()). */
export function BlockError({
  message,
  detail,
  onRetried,
  testId = "block-error",
}: BlockErrorProps) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return (
    <div
      role="alert"
      data-testid={testId}
      className="mt-6 flex flex-col items-start gap-3 rounded-lg bg-card p-4 shadow-card"
    >
      <p className="text-[15px] leading-[22px] text-foreground">{message}</p>
      {detail ? <p className="text-xs text-muted-foreground">{detail}</p> : null}
      <Button
        variant="outline"
        size="sm"
        disabled={pending}
        data-testid={`${testId}-retry`}
        onClick={() =>
          startTransition(() => {
            router.refresh();
            onRetried?.();
          })
        }
      >
        {pending ? "Carregando…" : "Tentar de novo"}
      </Button>
    </div>
  );
}

export interface BlockErrorBoundaryProps {
  /** The notice of this block ("Não foi possível carregar os gastos."). */
  message: string;
  /** Names the block in the test ids ("block-error-expenses"). */
  block: string;
  children: ReactNode;
}

interface BoundaryState {
  failed: boolean;
  digest?: string;
}

/** NFR3.32: the error of one block never reaches the page or the other blocks. */
export class BlockErrorBoundary extends Component<BlockErrorBoundaryProps, BoundaryState> {
  override state: BoundaryState = { failed: false };

  static getDerivedStateFromError(error: unknown): BoundaryState {
    const digest =
      typeof error === "object" && error !== null && "digest" in error
        ? String((error as { digest: unknown }).digest)
        : undefined;
    return { failed: true, digest };
  }

  override render() {
    if (!this.state.failed) return this.props.children;
    return (
      <BlockError
        message={this.props.message}
        detail={this.state.digest ? `Código: ${this.state.digest}` : undefined}
        testId={`block-error-${this.props.block}`}
        onRetried={() => this.setState({ failed: false, digest: undefined })}
      />
    );
  }
}
