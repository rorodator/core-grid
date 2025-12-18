# FAQ

## How do I load 100K rows?

Use managed mode for local exploration; for production, switch to controlled mode with server pagination.

## How do I localize labels?

`grid.setLanguage('en')` and override labels via `setLabels({ ... })`.

## Can I pin both left and right?

Yes. Enable `columnPinning` and use `grid.pinColumn(field, 'left'|'right')`.



