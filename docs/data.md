# Query and search

Inject the native modules at the script entry point. Both adapters return a
`Result<T[]>`: success contains all mapped rows; failure contains an error
code and public message, never partial rows. A mapper for an empty result is
not called. Results are gathered in memory, so limit the scope of each request.

## SuiteQL

```ts
const customers = createQuery(query, createGovernance(runtime)).execute({
  query: 'SELECT id FROM customer WHERE email = ? ORDER BY id',
  params: [email],
  map: row => Number(row.id)
});
```

Pass user values through bound `?` parameters, not SQL string interpolation.
The mapper receives a record of unknown values: validate or convert each field
before returning the application type. Specify a unique ordering for paged
queries to avoid missing or duplicate rows.

## Search

```ts
const customers = createSearch(search, createGovernance(runtime)).execute({
  search: {
    type: 'customer',
    filters: [['isinactive', 'is', 'F']],
    columns: [search.createColumn({ name: 'internalid', sort: search.Sort.ASC })]
  },
  map: row => row.id
});
```

The adapter forwards the search definition unchanged. Use a deterministic,
unique sort for paged searches. Native rows stay inside the mapping callback.

## Usage limits

Both requests accept `pageSize` (integer 5–1000, default 1000) and
`minimumUsage` (non-negative integer, default 10). The adapter checks the
threshold before opening the paged operation and before fetching each page.
It is not a reservation of units after the call. Falling below it returns
`LOW_GOVERNANCE`; invalid options return `INVALID_OPTIONS`. Native exceptions
are normalized through the core error helper.
