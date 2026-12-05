import withPlacementDeadline, {
  OrderPlacementOutcomeUnknownError,
} from "@/modules/order/utils/withPlacementDeadline";

describe("withPlacementDeadline", () => {
  afterEach(() => {
    jest.useRealTimers();
  });

  it("turns an unresolved placement response into an unknown outcome", async () => {
    jest.useFakeTimers();
    const request = new Promise<never>(() => undefined);
    const result = withPlacementDeadline(request, 1_000);
    const rejection = expect(result).rejects.toBeInstanceOf(
      OrderPlacementOutcomeUnknownError,
    );

    await jest.advanceTimersByTimeAsync(1_000);
    await rejection;
  });

  it("clears its deadline when placement resolves", async () => {
    jest.useFakeTimers();

    await expect(
      withPlacementDeadline(Promise.resolve("placed"), 1_000),
    ).resolves.toBe("placed");
    expect(jest.getTimerCount()).toBe(0);
  });
});
