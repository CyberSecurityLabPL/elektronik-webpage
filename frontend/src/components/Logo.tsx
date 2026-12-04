import Image from "next/image"

/** The school logo (CKZiU Elektronik) – shrinks together with the navbar. */
export default function Logo() {
  return (
    <Image
      src="/assets/logo/logo_zseis.png"
      alt="ZSEiS Elektronik"
      width={2163}
      height={1979}
      priority
      sizes="88px"
      className="block h-[80px] w-auto object-contain transition-[height] duration-200 group-data-[smaller=true]:h-[60px] hc:brightness-0 hc:invert"
    />
  )
}
