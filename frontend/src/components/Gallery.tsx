"use client"

import "lightgallery/css/lg-thumbnail.css"
import "lightgallery/css/lg-zoom.css"
import "lightgallery/css/lightgallery.css"
import type { LightGallery as LightGalleryInstance } from "lightgallery/lightgallery"
import lgThumbnail from "lightgallery/plugins/thumbnail"
import lgZoom from "lightgallery/plugins/zoom"
import LightGallery from "lightgallery/react"
import Image from "next/image"
import { useMemo, useRef, useState } from "react"
import { Button } from "./ui/button"

export interface GalleryPhoto {
  id: number
  alt: string
  width: number
  height: number
  /** Full size image, shown in the lightbox. */
  src: string
  /** Medium size image for the grid. */
  preview: string
  /** Small image for the lightbox thumbnail strip. */
  thumb: string
}

const PAGE_SIZE = 9
const COLUMN_WIDTH = 250
const ROW_HEIGHT = 10

export default function Gallery({ photos }: { photos: GalleryPhoto[] }) {
  const [visible, setVisible] = useState(PAGE_SIZE)
  const lightbox = useRef<LightGalleryInstance | null>(null)

  // One lightbox for the whole gallery (not one per photo).
  const dynamicEl = useMemo(
    () =>
      photos.map((photo) => ({
        src: photo.src,
        thumb: photo.thumb,
        alt: photo.alt,
      })),
    [photos]
  )

  return (
    <div className="flex w-full flex-col items-center justify-center gap-4">
      <section className="grid w-full auto-rows-[10px] grid-cols-[repeat(auto-fit,minmax(250px,1fr))]">
        {photos.slice(0, visible).map((photo, index) => {
          const height = Math.ceil((COLUMN_WIDTH * photo.height) / photo.width)
          const rowSpan = Math.ceil(height / ROW_HEIGHT) + 1

          return (
            <div
              key={photo.id}
              className="w-[250px] justify-self-center px-3"
              style={{ gridRow: `span ${rowSpan}` }}
            >
              <button
                type="button"
                className="group block overflow-hidden rounded-xl"
                onClick={() => lightbox.current?.openGallery(index)}
                aria-label={
                  photo.alt ? `Powiększ: ${photo.alt}` : "Powiększ zdjęcie"
                }
              >
                <Image
                  src={photo.preview}
                  alt={photo.alt}
                  width={photo.width}
                  height={photo.height}
                  sizes="250px"
                  className="cursor-pointer object-cover group-hover:opacity-75"
                />
              </button>
            </div>
          )
        })}
      </section>
      {visible < photos.length && (
        <Button
          variant="outline"
          onClick={() => setVisible(visible + PAGE_SIZE)}
        >
          Wczytaj więcej
        </Button>
      )}
      <LightGallery
        onInit={({ instance }) => {
          lightbox.current = instance
        }}
        speed={500}
        plugins={[lgThumbnail, lgZoom]}
        dynamic
        dynamicEl={dynamicEl}
      />
    </div>
  )
}
