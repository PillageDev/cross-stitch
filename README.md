# Stitch Lab

A standalone Next.js and TypeScript app for turning images into cross-stitch patterns. Use Node.js 24 and run these commands from this directory.

```sh
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000). If that port is in use, run `npm run dev -- --port 3100`.

Upload or drop an image onto the preview. Use **Pattern size** to set the number of stitches along the longest side and **Max colors** to limit the palette. Lower values preserve larger shapes and fewer details. Click a palette color to isolate it, or switch to **Original** to compare the image. You can pan with the arrow keys, zoom with **+** and **−**, and fit the chart with **0** when the preview has focus.

**Download pattern** exports a PNG with the numbered grid, per-color symbols, and a thread legend with color values and stitch counts. The palette uses sampled colors. Images are processed in the browser.

Run `npm run lint`, `npm run typecheck`, and `npm run build` to verify the app.

## GitHub Pages

1. In the GitHub repository, open **Settings → Pages** and set **Source** to **GitHub Actions**.
2. Push the app and workflow to `main`, or run **Deploy Stitch Lab to GitHub Pages** from the **Actions** tab after the workflow is on `main`.
3. Open the URL shown in the `github-pages` deployment.

The workflow publishes `out/` and reads the site's base path from GitHub Pages. For a local static preview, run `npm run build` and then `python3 -m http.server 3100 --directory out` from this directory. Run the server on a different port if port 3100 is in use.
