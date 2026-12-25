"use client"

import { getImageProps } from "next/image"
import { useMemo, useRef, useState } from "react"
import Lightbox, { type SlideImage } from "yet-another-react-lightbox"
import Counter from "yet-another-react-lightbox/plugins/counter"
import "yet-another-react-lightbox/plugins/counter.css"
import Thumbnails from "yet-another-react-lightbox/plugins/thumbnails"
import "yet-another-react-lightbox/plugins/thumbnails.css"
import Zoom from "yet-another-react-lightbox/plugins/zoom"
import "yet-another-react-lightbox/styles.css"
import type { GalleryPhoto } from "./Gallery"

const LABELS = {
  Previous: "Poprzednie zdjęcie",
  Next: "Następne zdjęcie",
  Close: "Zamknij",
  Lightbox: "Podgląd zdjęcia",
  "Photo gallery": "Galeria zdjęć",
  Carousel: "Karuzela",
  Slide: "Zdjęcie",
  "{index} of {total}": "{index} z {total}",
  Thumbnails: "Miniatury",
  "Zoom in": "Powiększ",
  "Zoom out": "Pomniejsz",
}

/**
 * Originals can be several MB, so the lightbox uses variants resized by
 * Next.js: the one matching the screen first, larger ones only after zooming.
 */
function toSlide(photo: GalleryPhoto): SlideImage {
  const { src, alt, width, height } = photo
  const { props } = getImageProps({
    src,
    alt,
    width,
    height,
    sizes: "100vw",
    quality: 80,
  })

  const variants = (props.srcSet ?? "").split(", ").map((entry) => {
    const [url, descriptor] = entry.split(" ")
    return { url, width: parseInt(descriptor) }
  })
  // Photos are never upscaled: the first variant wider than the original has
  // the original's size and all the following ones are identical.
  const largest = variants.findIndex((variant) => variant.width >= width)

  return {
    src: props.src,
    alt,
    width,
    height,
    thumbnail: photo.thumb,
    srcSet: variants
      .slice(0, largest === -1 ? undefined : largest + 1)
      .map((variant) => {
        const variantWidth = Math.min(variant.width, width)
        return {
          src: variant.url,
          width: variantWidth,
          height: Math.round((variantWidth * height) / width),
        }
      }),
  }
}

export default function GalleryLightbox({
  photos,
  initialIndex,
  onClosed,
}: {
  photos: GalleryPhoto[]
  initialIndex: number
  /** Called after the closing animation with the last viewed photo. */
  onClosed: (lastIndex: number) => void
}) {
  const [isOpen, setIsOpen] = useState(true)
  const lastIndex = useRef(initialIndex)
  const slides = useMemo(() => photos.map(toSlide), [photos])

  return (
    <Lightbox
      open={isOpen}
      close={() => setIsOpen(false)}
      index={initialIndex}
      slides={slides}
      plugins={[Counter, Thumbnails, Zoom]}
      labels={LABELS}
      carousel={{ preload: 2, padding: 0 }}
      controller={{ closeOnBackdropClick: true, closeOnPullDown: true }}
      thumbnails={{
        width: 88,
        height: 60,
        border: 2,
        borderColor: "transparent",
        borderRadius: 6,
        padding: 0,
        gap: 8,
        imageFit: "cover",
      }}
      zoom={{ maxZoomPixelRatio: 2, scrollToZoom: true }}
      styles={{
        root: {
          "--yarl__color_backdrop": "#0a0a0a",
          "--yarl__thumbnails_container_background_color": "#0a0a0a",
          "--yarl__thumbnails_thumbnail_active_border_color":
            "hsl(var(--primary))",
        },
      }}
      render={{
        // Miniature in the exact place of the photo until it loads.
        slideContainer: ({ slide, children }) => (
          <>
            {"thumbnail" in slide && slide.thumbnail && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={slide.thumbnail}
                alt=""
                aria-hidden
                className="pointer-events-none absolute inset-0 m-auto h-full w-full object-contain"
                style={{
                  maxWidth: (slide as SlideImage).width,
                  maxHeight: (slide as SlideImage).height,
                }}
              />
            )}
            {children}
          </>
        ),
      }}
      on={{
        view: ({ index }) => {
          lastIndex.current = index
        },
        exited: () => onClosed(lastIndex.current),
      }}
    />
  )
}
