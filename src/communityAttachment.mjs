export const maxAttachmentBytes = 3 * 1024 * 1024;

const formats = {
  pdf: "application/pdf",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  csv: "text/csv",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
};

export function inspectAttachment(name, bytes) {
  const fileName = String(name || "").trim();
  const extension = fileName.split(".").pop().toLowerCase();
  if (fileName.length > 140 || !/^[^/\\\u0000-\u001f\u007f]+\.[a-z0-9]+$/i.test(fileName) || !Object.hasOwn(formats, extension)) {
    throw new Error("Choose a PDF, JPG, PNG, WebP, CSV, or XLSX with a filename under 141 characters.");
  }
  if (bytes.length < 1 || bytes.length > maxAttachmentBytes) {
    throw new Error("Choose a nonempty file up to 3 MB.");
  }

  const begins = (...signature) => signature.every((byte, index) => bytes[index] === byte);
  let valid;
  switch (extension) {
    case "pdf": valid = begins(37, 80, 68, 70, 45); break;
    case "jpg":
    case "jpeg": valid = begins(255, 216, 255); break;
    case "png": valid = begins(137, 80, 78, 71, 13, 10, 26, 10); break;
    case "webp":
      valid = begins(82, 73, 70, 70) && [87, 69, 66, 80].every((byte, index) => bytes[index + 8] === byte);
      break;
    case "csv":
      try {
        const content = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
        valid = content.trim() !== "" && !/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(content);
      } catch { valid = false; }
      break;
    case "xlsx": {
      const content = begins(80, 75, 3, 4) ? new TextDecoder("latin1").decode(bytes) : "";
      valid = content.includes("[Content_Types].xml") && content.includes("xl/workbook.xml");
      break;
    }
  }
  if (!valid) throw new Error("The file contents do not match the format. Try exporting the original again.");
  return { name: fileName, size: bytes.length, contentType: formats[extension] };
}
