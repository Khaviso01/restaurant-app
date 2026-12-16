import { createHash } from "node:crypto";

// Limit the stored photo to 5 MiB and allow for base64 overhead only on menu writes.
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
export const MAX_MENU_BODY_BYTES = Math.ceil(MAX_IMAGE_BYTES / 3) * 4 + 250000;
export const IMAGE_ROUTE = /^\/api\/menu-images\/([a-f0-9]{64})$/;

function invalid(status, message) {
  throw Object.assign(new Error(message), { status });
}

// Check file signatures independently of the MIME type supplied by the browser.
function hasImageSignature(bytes, mime) {
  if (mime === "image/png")
    return bytes.length >= 24 &&
      bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])) &&
      bytes.toString("ascii", 12, 16) === "IHDR";
  if (mime === "image/jpeg")
    return bytes.length >= 4 && bytes[0] === 255 && bytes[1] === 216 &&
      bytes[2] === 255 && bytes.at(-2) === 255 && bytes.at(-1) === 217;
  return bytes.length >= 16 &&
    bytes.toString("ascii", 0, 4) === "RIFF" &&
    bytes.toString("ascii", 8, 12) === "WEBP" &&
    ["VP8 ", "VP8L", "VP8X"].includes(bytes.toString("ascii", 12, 16));
}

// Decode the temporary upload and create an immutable, content-addressed image reference.
export function decodeMenuImage(upload) {
  if (typeof upload !== "string")
    invalid(400, "Choose a JPG, PNG or WebP image.");
  const prefix = /^data:(image\/(?:jpeg|png|webp));base64,/.exec(upload);
  if (!prefix)
    invalid(400, "Choose a JPG, PNG or WebP image.");
  const encoded = upload.slice(prefix[0].length);
  if (encoded.length > Math.ceil(MAX_IMAGE_BYTES / 3) * 4)
    invalid(413, "Choose an image no larger than 5 MB.");
  if (!encoded || encoded.length % 4 || !/^[A-Za-z0-9+/]+={0,2}$/.test(encoded))
    invalid(400, "The image upload is invalid.");
  const bytes = Buffer.from(encoded, "base64");
  if (bytes.length > MAX_IMAGE_BYTES)
    invalid(413, "Choose an image no larger than 5 MB.");
  if (bytes.toString("base64") !== encoded || !hasImageSignature(bytes, prefix[1]))
    invalid(400, "The selected file is not a supported image.");
  const id = createHash("sha256").update(prefix[1]).update(bytes).digest("hex");
  return { id, bytes, mime: prefix[1], path: "/api/menu-images/" + id };
}

// Store the binary file in the same transaction as the menu change. Identical files are reused.
export async function storeMenuImage(tx, image) {
  await tx.run(
    "INSERT INTO menu_images (id,mime,bytes) VALUES (?,?,?) ON CONFLICT (id) DO NOTHING",
    image.id, image.mime, image.bytes,
  );
}
