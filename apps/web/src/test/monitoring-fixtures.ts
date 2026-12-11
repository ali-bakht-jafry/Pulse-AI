// Explicit isolated unit-test fixtures. Never imported by production modules.
export const fixtureRecord = {
  id: '34b11af2-c82a-4119-9b38-74986fa5b705',
  requestedAt: '2026-12-11T06:00:00.000Z',
  completedAt: '2026-12-11T06:00:00.145Z',
  endpoint: 'https://httpbin.org/anything',
  method: 'POST',
  latencyMs: 145,
  statusCode: 200,
  success: true,
  responseBytes: 100,
  bodyTruncated: false,
  errorCode: null,
};
export const fixtureDetail = {
  ...fixtureRecord,
  requestPayload: { isolatedFixture: true },
  bodyKind: 'json',
  responseBody: { echo: '<script>untrusted</script>' },
  contentType: 'application/json',
  errorMessage: null,
};
export const fixtureRecords = {
  data: [fixtureRecord],
  meta: {
    page: 1,
    pageSize: 10,
    total: 12,
    totalPages: 2,
    from: '2026-12-10T06:01:00.000Z',
    to: '2026-12-11T06:01:00.000Z',
  },
};
export const fixtureStatistics = {
  data: {
    total: 12,
    successful: 11,
    failed: 1,
    responses: 12,
    averageLatencyMs: 145,
    maximumLatencyMs: 250,
    successRate: (11 / 12) * 100,
    lastRequestedAt: fixtureRecord.requestedAt,
    trend: [
      {
        timestamp: fixtureRecord.requestedAt,
        total: 12,
        successful: 11,
        failed: 1,
        responses: 12,
        averageLatencyMs: 145,
        maximumLatencyMs: 250,
        successRate: (11 / 12) * 100,
      },
    ],
  },
  meta: {
    from: '2026-12-10T06:01:00.000Z',
    to: '2026-12-11T06:01:00.000Z',
    bucketMinutes: 15,
    timezone: 'UTC',
  },
};
