# HTTP, cache and background tasks

Inject the native SuiteScript modules in the script entry point. These adapters are synchronous and do not log request bodies, task parameters or platform exceptions.

| Factory | Operations | Successful result data |
| --- | --- | --- |
| `createHttp(https, governance?)` | `request({ method, url, headers?, body? })` | Response code, headers and body. A non-2xx response is still a completed request; check its code. |
| `createCache(cache, name)` | `get(key)`, `put(key, value, ttl?)`, `remove(key)` | String or `null` for reads; no value for writes. Uses the native default private scope. TTL is in seconds (minimum 300). |
| `createTask(task, governance?)` | `submitScheduled(options)`, `submitMapReduce(options)`, `status(taskId)` | Task ID for submission; native status string (or null if unavailable) for lookup. Options accept a script ID, optional deployment ID and parameters. |

```ts
const tasks = createTask(task, createGovernance(runtime));
const result = tasks.submitMapReduce({
  scriptId: 'customscript_rebuild_summary',
  deploymentId: 'customdeploy_rebuild_summary',
  params: { custscript_period: '2026-01' }
});
if (result.ok) {
  // Persist result.data in the caller and check tasks.status(id) in a later execution.
}
```

Failures use the core `Result` error shape. If governance is supplied, the adapters check for at least 10 units before an HTTPS request and 20 before a submission. Requests and submissions are never retried. A missing task ID is not proof the submission had no effect; do not resubmit automatically.
