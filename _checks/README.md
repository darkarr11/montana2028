# Montana 2028 site checks

The homepage tells one story. For another proposal, copy a short article such as `platform-voting.html` and give it a new file name. Replace its text, title, social metadata and issue links. Use the file name with underscores after `montana2028_` as the new discussion key in both `#policy` and `#policy-comments`. Keep existing discussion keys stable.

Add one direct link to the list in `index.html#issues`. The list adapts to its length. Add contextual links wherever a reader would ask how the proposal works. The header already points to this directory on every page. Preserve links that people have already shared.

## Offline checks

Run `node _checks/check.cjs` with Chrome and Playwright available. Add `--blabs-only` to focus on the discussion tests or `--json` for individual results. The test discovers the public articles from the root HTML files. It intercepts requests, stores simulated comments in memory and exercises a second selection during three incoming updates. It also checks internal links, page widths, the tax inputs and the rate transfer. Keep this directory outside the published site.

## Estimating a rate

Use the Scenario worksheet for added corporate tax relief, garbage funding and new taxable business purchases. Enter amounts above the existing tax and sales base only. Keep `budget-defaults.js` in sync with the workbook. Update the article and household example when the underlying estimates change. The household calculator accepts a rate through the URL and keeps personal amounts on the device.
