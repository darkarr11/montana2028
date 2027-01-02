# Montana 2028 site checks

The homepage tells one story. For another proposal, copy a short article such as `platform-voting.html` and give it a new file name. Replace its text, title, social metadata and issue links. Use the file name with underscores after `montana2028_` as the new discussion key in both `#policy` and `#policy-comments`. Keep existing discussion keys stable.

Add one direct link to the list in `index.html#issues`. The list adapts to its length. Add contextual links wherever a reader would ask how the proposal works. The header already points to this directory on every page. Preserve links that people have already shared.

## Draft legislation

The header and footer link to `bills/`. Each numbered draft appears once, with links to its proposals and review notes. After changing the mapping in `_checks/render-bills.py` or a proposal title, run `python3 _checks/render-bills.py --index-only` to refresh the directory from the published pages. Rendering a new approved packet also updates the list.

## AI reader and MCP

After editing a proposal or the homepage, run `node _checks/export-ai.cjs` and include the regenerated `llms.txt`, `llms-full.txt` and `montana2028.md` in the release. The full site check runs `--check` to catch stale exports. The reader uses the homepage directory and public section overviews, with static content and source links. Keep the marker, title and source lines compatible with `ai/montana2028.py`.

Run `node _checks/ai-tip.cjs` to verify the prompt is gone and test the download links and MCP setup offline. Run `uv run _checks/test_mcp.py` to test the MCP protocol against the local export. Add `--live` after deployment to verify the public copy. The official SDK downloads on first use. The public MCP setup guide lives at `ai/index.html`.

## Offline checks

Run `node _checks/check.cjs` with Chrome and Playwright available. Add `--blabs-only` to focus on the discussion tests or `--json` for individual results. The test discovers the public articles from the root HTML files. It intercepts requests, stores simulated comments in memory and exercises a second selection during three incoming updates. It also checks internal links, page widths, the tax inputs and the rate transfer. Keep this directory outside the published site.

## Estimating a rate

Use the Scenario worksheet for corporate tax relief and new taxable business purchases. Enter amounts above the existing tax and sales base only. Keep `budget-defaults.js` in sync with the workbook. Update the article and household example when the underlying estimates change. The household calculator accepts a rate through the URL and keeps personal amounts on the device.
