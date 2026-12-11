// Request facts for Server Actions: origin (NFR14.2), real client address (NFR3.7) and the
// correlation id set by the proxy (NFR13.2).
import { headers } from "next/headers";
import { correlationIdFrom } from "@/platform/log/observe";
import { clientAddress } from "@/platform/rate-limit/keys";

export const CORRELATION_HEADER = "x-correlation-id";
/** U7 (BR21.4, BR21.22): set only by the proxy when the accepted versions are not current. */
export const ACCEPTANCE_PENDING_HEADER = "x-acceptance-pending";

export interface RequestMeta {
  origin: string | null;
  address: string;
  correlationId: string;
  /** U7: the protected actions refuse without effect while true. */
  acceptancePending?: boolean;
}

export async function requestMeta(): Promise<RequestMeta> {
  const list = await headers();
  return {
    origin: list.get("origin"),
    address: clientAddress(list),
    correlationId: correlationIdFrom(list.get(CORRELATION_HEADER)),
    acceptancePending: list.get(ACCEPTANCE_PENDING_HEADER) === "1",
  };
}
