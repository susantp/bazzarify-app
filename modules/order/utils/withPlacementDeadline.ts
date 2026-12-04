export const ORDER_PLACEMENT_DEADLINE_MS = 30_000;

export class OrderPlacementOutcomeUnknownError extends Error {
  constructor() {
    super(
      "Order status could not be confirmed. Check Orders before trying again.",
    );
    this.name = "OrderPlacementOutcomeUnknownError";
  }
}

export default function withPlacementDeadline<T>(
  request: Promise<T>,
  deadlineMs = ORDER_PLACEMENT_DEADLINE_MS,
): Promise<T> {
  let timeout: ReturnType<typeof setTimeout> | undefined;
  const deadline = new Promise<never>((_, reject) => {
    timeout = setTimeout(
      () => reject(new OrderPlacementOutcomeUnknownError()),
      deadlineMs,
    );
  });

  return Promise.race([request, deadline]).finally(() => {
    if (timeout !== undefined) {
      clearTimeout(timeout);
    }
  });
}
