"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useState } from "react";

import {
  deleteImageAction,
  moveImageAction,
  updateImageAltAction,
} from "@/app/admin/(panel)/proizvodi/actions";
import { bannedWordHits, describeBannedWords } from "@/domain/banned-words";
import { LIMITS } from "@/shared/limits";

import { ActionButton, MoveButtons } from "./action-button";
import { TextField } from "./fields";
import { UploadButton } from "./image-field";
import { useNotice } from "./notice";
import { Callout, Card } from "./page-shell";
import { uploadImage } from "./upload-client";

type ProductImage = {
  id: string;
  colorId: string | null;
  url: string;
  alt: string;
  isVideo: boolean;
};

/** Gallery per colour: upload, order, alt text, delete. */
export function ProductImages({
  productId,
  colors,
  images,
  bannedWords,
  uploadsConfigured,
}: {
  productId: string;
  colors: { id: string; name: string }[];
  images: ProductImage[];
  bannedWords: string[];
  uploadsConfigured: boolean;
}) {
  const groups = [
    ...colors.map((c) => ({ id: c.id as string | null, name: c.name })),
    { id: null, name: "Za sve boje" },
  ];
  return (
    <Card title="Fotografije">
      {!uploadsConfigured && (
        <Callout>Upload fotografija nije podešen (nedostaju Cloudinary podaci na serveru).</Callout>
      )}
      <p className="mb-5 text-sm text-muted">
        JPEG, PNG, WebP ili AVIF, najviše {LIMITS.PRODUCT_IMAGES_PER_COLOR_MAX} po boji.
      </p>
      <div className="space-y-8">
        {groups.map((group) => (
          <ColorGallery
            key={group.id ?? "all"}
            productId={productId}
            colorId={group.id}
            name={group.name}
            images={images.filter((i) => i.colorId === group.id)}
            bannedWords={bannedWords}
            disabled={!uploadsConfigured}
          />
        ))}
      </div>
    </Card>
  );
}

function ColorGallery({
  productId,
  colorId,
  name,
  images,
  bannedWords,
  disabled,
}: {
  productId: string;
  colorId: string | null;
  name: string;
  images: ProductImage[];
  bannedWords: string[];
  disabled: boolean;
}) {
  const router = useRouter();
  const notice = useNotice();
  const [busy, setBusy] = useState(false);

  /** One request per photo: a bad file does not stop the others. */
  async function upload(files: File[]) {
    setBusy(true);
    const failures: string[] = [];
    for (const file of files) {
      const result = await uploadImage(file, { productId, colorId });
      if (!result.ok) failures.push(`${file.name}: ${result.message}`);
    }
    setBusy(false);
    if (failures.length < files.length) router.refresh();
    if (failures.length > 0) notice.error(failures.join(" "));
    else notice.success(files.length === 1 ? "Fotografija je dodana." : "Fotografije su dodane.");
  }

  return (
    <section aria-label={`Fotografije: ${name}`}>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <h3 className="font-semibold">
          {name} <span className="font-normal text-muted">({images.length})</span>
        </h3>
        <UploadButton
          label="Dodaj fotografije"
          name={`Dodaj fotografije: ${name}`}
          multiple
          busy={busy}
          disabled={disabled || images.length >= LIMITS.PRODUCT_IMAGES_PER_COLOR_MAX}
          onFiles={upload}
        />
      </div>
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {images.map((image, i) => (
          <li key={image.id} className="rounded-sm border border-line p-3">
            <div className="relative mb-3 aspect-[4/5] overflow-hidden bg-cream">
              {image.isVideo ? (
                <span className="flex h-full items-center justify-center text-muted">Video</span>
              ) : (
                <Image
                  src={image.url}
                  alt={image.alt}
                  fill
                  sizes="(min-width: 640px) 300px, 90vw"
                  className="object-cover"
                />
              )}
            </div>
            <AltEditor image={image} position={i + 1} bannedWords={bannedWords} />
            <div className="mt-2 flex justify-between">
              <MoveButtons
                action={moveImageAction}
                input={{ id: image.id }}
                name={`fotografija ${i + 1}`}
                first={i === 0}
                last={i === images.length - 1}
                horizontal
              />
              <ActionButton
                action={deleteImageAction}
                input={{ id: image.id }}
                confirm="Obrisati fotografiju?"
                label={`Obriši fotografiju ${i + 1}`}
                variant="ghost"
                className="text-sale!"
              >
                Obriši
              </ActionButton>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

function AltEditor({
  image,
  position,
  bannedWords,
}: {
  image: ProductImage;
  position: number;
  bannedWords: string[];
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const alt = draft ?? image.alt;
  const hits = bannedWordHits({ name: "", imageAlts: [alt] }, bannedWords);
  return (
    <>
      <TextField
        label={`Opis fotografije ${position}`}
        value={alt}
        onValue={setDraft}
        max={LIMITS.IMAGE_ALT_MAX}
        error={hits.length > 0 ? `Zabranjena riječ: ${describeBannedWords(hits)}` : undefined}
      />
      {draft !== null && draft !== image.alt && (
        <ActionButton
          action={updateImageAltAction}
          input={{ id: image.id, alt }}
          label={`Sačuvaj opis fotografije ${position}`}
          className="mt-2"
          onSuccess={() => setDraft(null)}
        >
          Sačuvaj opis
        </ActionButton>
      )}
    </>
  );
}
