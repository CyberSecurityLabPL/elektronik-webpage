"use client"

import { cn } from "@/lib/utils"
import dynamic from "next/dynamic"
import Image from "next/image"
import { useRef, useState, type CSSProperties } from "react"

export interface GalleryPhoto {
  id: number
  alt: string
  width: number
  height: number
  /** Original image – source of the optimised variants in the lightbox. */
  src: string
  /** ~1000px image – source of the grid tiles. */
  preview: string
  /** ~245px image for the lightbox thumbnails and placeholders. */
  thumb: string
}

// The lightbox is only downloaded by visitors who are about to open a photo.
const loadLightbox = () => import("./GalleryLightbox")
const GalleryLightbox = dynamic(loadLightbox, { ssr: false })

/** Tiles loaded immediately, roughly the first screen. */
const EAGER_TILES = 8

/**
 * Justified rows: every tile keeps the proportions of its photo and all tiles
 * in a row are equally high. It is plain flexbox – `flex-basis` and
 * `flex-grow` proportional to the aspect ratio – so the server renders the
 * final layout and nothing moves while the photos load.
 */
export default function Gallery({ photos }: { photos: GalleryPhoto[] }) {
  const [openIndex, setOpenIndex] = useState<number | null>(null)
  const tiles = useRef<(HTMLButtonElement | null)[]>([])

  return (
    <>
      <ul className="flex w-full flex-wrap gap-2 px-2 pb-16 pt-4 [--row-height:100px] after:grow-[1000] after:content-[''] sm:[--row-height:180px] md:px-0 lg:gap-3 lg:[--row-height:240px]">
        {photos.map((photo, index) => {
          const ratio = photo.width / photo.height

          return (
            <li
              key={photo.id}
              className="max-w-full"
              style={
                {
                  flexGrow: ratio,
                  flexBasis: `calc(var(--row-height) * ${ratio})`,
                } as CSSProperties
              }
            >
              <button
                ref={(element) => {
                  tiles.current[index] = element
                }}
                type="button"
                className="group relative block w-full cursor-zoom-in overflow-hidden rounded-lg bg-background-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                style={{ aspectRatio: ratio }}
                aria-label={`Powiększ zdjęcie ${index + 1} z ${photos.length}${photo.alt ? `: ${photo.alt}` : ""}`}
                onPointerEnter={loadLightbox}
                onFocus={loadLightbox}
                onClick={() => setOpenIndex(index)}
              >
                <Tile photo={photo} ratio={ratio} eager={index < EAGER_TILES} />
              </button>
            </li>
          )
        })}
      </ul>
      {openIndex !== null && (
        <GalleryLightbox
          photos={photos}
          initialIndex={openIndex}
          onClosed={(lastIndex) => {
            setOpenIndex(null)
            // Continue browsing from the photo that was viewed last.
            const tile = tiles.current[lastIndex]
            tile?.scrollIntoView({ block: "nearest", behavior: "instant" })
            tile?.focus({ preventScroll: true })
          }}
        />
      )}
    </>
  )
}

function Tile({
  photo,
  ratio,
  eager,
}: {
  photo: GalleryPhoto
  ratio: number
  eager: boolean
}) {
  const [isLoaded, setIsLoaded] = useState(false)
  const [hasFailed, setHasFailed] = useState(false)

  return (
    <Image
      src={photo.preview}
      alt={photo.alt}
      fill
      // On phones wide photos take a whole row, the others share it.
      sizes={`(max-width: 640px) ${ratio > 1.5 ? 100 : 60}vw, ${Math.round(ratio * 290)}px`}
      loading={eager ? "eager" : "lazy"}
      // If the optimised variant can't be generated, show the file itself.
      unoptimized={hasFailed}
      onError={() => setHasFailed(true)}
      onLoad={() => setIsLoaded(true)}
      className={cn(
        "object-cover transition duration-500 ease-out group-hover:scale-[1.03]",
        // Eager photos are never hidden – they may load before hydration.
        !eager && !isLoaded && "opacity-0"
      )}
    />
  )
}
