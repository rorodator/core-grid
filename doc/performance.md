# Performance

MyGRID is designed to stay responsive with large datasets. This page summarizes the main levers.

## Virtualization (default)

- Renders only visible rows; updates window on scroll.
- Pinning remains sticky; center scroll handles horizontal overflow.

Tips:
- Prefer `columnAutoResize: false` when exact widths are needed; auto‑resize can trigger extra measurement.
- Avoid overly expensive cell `formatter` logic; cache or precompute when possible.

## Large datasets

- Use managed mode for local exploration; switch to controlled mode for server pagination when rows > 100K.
- Batch updates (`setData`) and call `repaint()` only when necessary.

## Grouping

- Build aggregates with simple reducers (`sum|min|max|avg`) where possible.
- For expensive custom aggregations, consider server‑side precomputation.



