import Gallery, { type GalleryPhoto } from "@/components/Gallery"
import Header from "@/components/Header"
import { getImages } from "@/lib/api"
import { getImage } from "@/lib/utils"
import type { Metadata } from "next"

export const metadata: Metadata = {
  title: "Elektronik - Galeria",
  description: "Zobacz zdjęcia z życia naszej szkoły!",
  keywords: ["grafika", "zdjecia", "galeria", "ckziu"],
}

export default async function Page() {
  const data = await getImages()

  // Only what the gallery needs is sent to the browser, not the whole
  // Strapi response with every image format.
  const photos: GalleryPhoto[] = (data?.files ?? []).flatMap((file) =>
    file.mime?.startsWith("image/") && file.width && file.height
      ? {
          id: file.id,
          alt: file.alternativeText || file.caption || "",
          width: file.width,
          height: file.height,
          src: getImage(file.url),
          preview: getImage(file.formats?.large?.url ?? file.url),
          thumb: getImage(file.formats?.thumbnail?.url ?? file.url),
        }
      : []
  )

  return (
    <div className="flex h-full w-full flex-col items-center justify-center">
      <Header title="Galeria" subtitle="Zobacz zdjęcia naszej szkoły." />
      {photos.length ? (
        <Gallery photos={photos} />
      ) : (
        <p className="text-muted-foreground">Brak zdjęć w galerii.</p>
      )}
    </div>
  )
}
