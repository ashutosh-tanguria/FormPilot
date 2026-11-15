export async function extract(file) {
  if (/\.pdf$/i.test(file.name)) {
    const pdf = await import("./vendor/pdf.min.mjs");
    pdf.GlobalWorkerOptions.workerSrc = new URL(
      "./vendor/pdf.worker.min.mjs",
      import.meta.url,
    ).href;
    const task = pdf.getDocument({
      data: await file.arrayBuffer(),
      isEvalSupported: false,
      useWasm: false,
      disableFontFace: true,
    });
    try {
      const doc = await task.promise;
      let out = "";
      for (let i = 1; i <= Math.min(doc.numPages, 40); i++) {
        const page = await doc.getPage(i);
        out +=
          (await page.getTextContent()).items
            .map((x) => (x.str || "") + (x.hasEOL ? "\n" : " "))
            .join("") + "\n";
      }
      return out.slice(0, 500000);
    } finally {
      await task.destroy();
    }
  }
  if (/\.docx$/i.test(file.name)) {
    const { unzipSync } = await import("./vendor/zip.js");
    const data = unzipSync(new Uint8Array(await file.arrayBuffer()), {
      filter: (x) => x.name === "word/document.xml" && x.originalSize < 5000000,
    })["word/document.xml"];
    if (!data) throw Error();
    const xml = new DOMParser().parseFromString(
      new TextDecoder().decode(data),
      "application/xml",
    );
    return [...xml.getElementsByTagNameNS("*", "p")]
      .map((x) => x.textContent)
      .join("\n")
      .slice(0, 500000);
  }
  const text = await file.text();
  if (/\.json$/i.test(file.name))
    return Object.entries(JSON.parse(text))
      .filter(([, v]) => ["number", "string"].includes(typeof v))
      .map(([k, v]) => k + ": " + v)
      .join("\n")
      .slice(0, 500000);
  return text.slice(0, 500000);
}
