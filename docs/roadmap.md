# Expansion roadmap

The numbered catalog in `src/expansion/catalog.json` tracks all 1,000 proposals. Run `npm run catalog:status -- --list-pending` to list entries awaiting an implementation.

| Pending area | Implementation and verification |
| --- | --- |
| PDF rendering and redaction | Add a local renderer for raster exports, page comparisons and OCR. Verify permanent redaction by reopening the saved file and checking both rendered pixels and extracted objects. |
| Advanced image tools | Add offline engines for subject segmentation, document OCR, and higher-quality image restoration. Keep large models out of the page's initial load. |
| Video and audio editing | Test compatible browser codecs before transcoding. Verify any new trim, crop, subtitle, or compression feature on real files and check output timing, dimensions, and tracks. |
| DNS and public IP information | Choose a free endpoint, describe which inputs it receives, and require an explicit user action for the request. |
| Data and document tools | Select maintainable parsers for remaining file formats. Verify generated output in the target application, including formats with embedded metadata. |
| Stateful study and planning tools | Build keyboard-accessible interfaces and test edit, undo, import, export and reload behavior where those actions apply. |

Use representative input and failure cases for each engine. Add an operation to the public registry once its working implementation and fixture are in place.
