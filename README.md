# Super Sketch Studio

A browser-based drawing app with a canvas, tracing overlay, local reference pictures, and keyword search through Openverse.

## Picture sources

Use **Openverse search** to find online pictures, or **Upload from device** to choose a local image.

- **Openverse search:** Enter a name such as `temple`, `bird`, `peacock`, or `lion`. Results come from the Openverse images API, which provides openly licensed images. No API key is required; internet access is needed and anonymous rate limits apply. Check each result's source and license before reusing it.
- **Upload from device:** Choose an image from your computer or phone. It is loaded in the browser for the current session and is not uploaded or saved in the project.

Run the app from a local server for Openverse searches, for example:

```sh
python3 -m http.server 8080
```

Then open `http://localhost:8080`.

## Drawing features

- **Trace:** Shows the selected reference image lightly over the drawing canvas.
- **Save PNG:** Downloads the canvas as a PNG.
- **Undo, clear, brush tools, colors, and stamps:** Edit the drawing with the toolbar.

The manually written **How to Draw** button has been removed. It did not analyze the selected image or provide reliable image-specific directions.

## Configuration

- `IMAGE_SEARCH.endpoint` and `IMAGE_SEARCH.pageSize` configure Openverse search in `config.js`.
- `THEME`, `CANVAS`, `BRUSH_SIZES`, `COLORS`, and `STAMPS` configure the theme and drawing tools.
