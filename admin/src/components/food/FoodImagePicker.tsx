import { Upload } from "lucide-react-native";
import { useRef, useState, type ChangeEvent } from "react";
import { Image, View } from "react-native";
import { color } from "../../theme/tokens";
import { Button } from "../common/Button";
import { T } from "../common/Typography";
import { ImageFood } from "./FoodImage";

export type SelectedFoodImage = { dataUrl: string; name: string };

const maxBytes = 5 * 1024 * 1024;
const maxOriginalBytes = 25 * 1024 * 1024;
const maxDimension = 1600;

function readDataUrl(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Could not read the image."));
    reader.readAsDataURL(file);
  });
}

// Preserve already optimised photos; resize large originals while keeping aspect ratio and transparency.
async function preparePhoto(file: File): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const image = new window.Image();
    image.src = url;
    await image.decode();
    if (file.size <= maxBytes && Math.max(image.naturalWidth, image.naturalHeight) <= maxDimension)
      return await readDataUrl(file);
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Could not prepare the image.");
    const mime = file.type === "image/jpeg" ? "image/jpeg" : "image/webp";
    // Reduce dimensions further on browsers that fall back to a larger PNG encoding.
    for (const dimension of [maxDimension, 1200, 900]) {
      const scale = Math.min(1, dimension / Math.max(image.naturalWidth, image.naturalHeight));
      canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      const photo = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, mime, 0.88));
      if (photo && photo.size <= maxBytes) return await readDataUrl(photo);
    }
    throw new Error("Could not optimise the photo below 5 MB. Choose a smaller image.");
  } finally {
    URL.revokeObjectURL(url);
  }
}

// The admin dashboard runs on web, so use the browser's native file chooser.
export function FoodImagePicker({
  existing,
  selected,
  onSelect,
  disabled,
  reading,
  onReading,
}: {
  existing?: string;
  selected: SelectedFoodImage | null;
  onSelect: (image: SelectedFoodImage | null) => void;
  disabled: boolean;
  reading: boolean;
  onReading: (reading: boolean) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [error, setError] = useState("");

  // Read a local photo for preview. No image is committed until the food item is saved.
  async function choose(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setError("");
    onReading(true);
    try {
      if (!["image/jpeg", "image/png", "image/webp"].includes(file.type))
        throw new Error("Choose a JPG, PNG or WebP image.");
      if (file.size > maxOriginalBytes)
        throw new Error("Choose a photo no larger than 25 MB.");
      const dataUrl = await preparePhoto(file);
      onSelect({ dataUrl, name: file.name });
    } catch (error) {
      setError(error instanceof Error ? error.message : "Could not open the selected image.");
    } finally {
      onReading(false);
    }
  }

  return (
    <View style={{ gap: 10 }}>
      <T weight="semi">Food image</T>
      <input
        ref={input}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        aria-label="Choose a food image from your device"
        style={{ display: "none" }}
        onChange={choose}
        disabled={disabled}
      />
      <View
        style={{
          borderWidth: 1,
          borderStyle: "dashed",
          borderColor: color.border,
          borderRadius: 16,
          padding: 16,
          gap: 12,
          alignItems: "flex-start",
        }}
      >
        {selected ? (
          <Image
            source={{ uri: selected.dataUrl }}
            accessibilityLabel="Selected food photo preview"
            resizeMode="contain"
            style={{ width: 150, height: 150, backgroundColor: color.canvas, borderRadius: 12 }}
          />
        ) : existing ? (
          <ImageFood food={existing} style={{ width: 150, height: 150 }} />
        ) : (
          <View style={{ width: 150, height: 150, borderRadius: 12, backgroundColor: color.canvas, justifyContent: "center", alignItems: "center" }}>
            <Upload size={28} color={color.muted} />
          </View>
        )}
        <Button
          secondary
          label={reading ? "Preparing image…" : selected || existing ? "Replace image" : "Choose image"}
          icon={<Upload size={16} color={color.ink} />}
          disabled={disabled}
          onPress={() => input.current?.click()}
        />
        {selected && (
          <>
            <T style={{ color: color.ink }} numberOfLines={2}>{selected.name}</T>
            <Button
              secondary
              label="Remove selected image"
              disabled={disabled}
              onPress={() => { setError(""); onSelect(null); }}
            />
          </>
        )}
        <T style={{ color: color.muted, fontSize: 13 }}>JPG, PNG or WebP · Up to 25 MB · Large photos optimised automatically</T>
        {!!error && <T accessibilityLiveRegion="polite" style={{ color: color.red }}>{error}</T>}
      </View>
    </View>
  );
}
