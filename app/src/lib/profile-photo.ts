import { useMutation } from "convex/react";
import * as ImagePicker from "expo-image-picker";
import { useCallback, useState } from "react";

import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";

const MAX_BYTES = 5 * 1024 * 1024;

/** Pick a square profile photo from the library and upload it to Convex storage. */
export function useProfilePhoto() {
  const uploadUrl = useMutation(api.users.photoUploadUrl);
  const setPhoto = useMutation(api.users.setPhoto);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const pick = useCallback(async () => {
    setError(null);
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: "images", allowsEditing: true, aspect: [1, 1], quality: 0.7 });
    if (result.canceled) return;
    const asset = result.assets[0];
    if (asset.fileSize && asset.fileSize > MAX_BYTES) {
      setError("Pick an image under 5 MB");
      return;
    }
    setBusy(true);
    try {
      const blob = await (await fetch(asset.uri)).blob();
      const url = await uploadUrl();
      const res = await fetch(url, { method: "POST", headers: { "Content-Type": asset.mimeType ?? blob.type ?? "image/jpeg" }, body: blob });
      if (!res.ok) throw new Error(`upload ${res.status}`);
      const { storageId } = (await res.json()) as { storageId: Id<"_storage"> };
      await setPhoto({ storageId });
    } catch {
      setError("Couldn't upload the photo. Try again.");
    } finally {
      setBusy(false);
    }
  }, [uploadUrl, setPhoto]);

  const remove = useCallback(async () => {
    setError(null);
    await setPhoto({ storageId: null });
  }, [setPhoto]);

  return { pick, remove, busy, error };
}
