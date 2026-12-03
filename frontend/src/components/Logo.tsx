"use client"

import { AnimatePresence, motion } from "framer-motion"
import Image from "next/image"
import { useEffect, useState } from "react"

const LOGO_CLASSES =
  "block h-[80px] w-auto object-contain transition-[height] duration-200 group-data-[smaller=true]:h-[60px] md:h-[80px]"

/**
 * Alternates between the Elektronik and the ZSEiS logo every 10 seconds.
 * The theme variant is chosen with CSS (`hc:`), so the server and the client
 * render the same markup and there is no hydration mismatch.
 */
const Logo = () => {
  const [showSchoolLogo, setShowSchoolLogo] = useState(false)

  useEffect(() => {
    const interval = setInterval(
      () => setShowSchoolLogo((previous) => !previous),
      10_000
    )
    return () => clearInterval(interval)
  }, [])

  return (
    <div className="relative flex h-[80px] w-auto items-center transition-[height] duration-200 group-data-[smaller=true]:h-[60px] md:h-[80px]">
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={showSchoolLogo ? "zseis" : "elektronik"}
          initial={{ opacity: 0, scale: 0.92, y: 16 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.92, y: -16 }}
          transition={{
            type: "spring",
            stiffness: 150,
            damping: 24,
            opacity: { duration: 0.38 },
          }}
          className="flex h-full w-auto items-center"
        >
          {showSchoolLogo ? (
            <Image
              src="/assets/logo/logo_zseis.png"
              alt="ZSEiS Elektronik"
              width={160}
              height={100}
              className={LOGO_CLASSES}
            />
          ) : (
            <>
              <Image
                src="/assets/logo/animated/logo_blue-initial.svg"
                alt="Elektronik"
                priority
                width={160}
                height={100}
                className={`${LOGO_CLASSES} hc:hidden`}
              />
              <Image
                src="/assets/logo/logo_highcontrast.svg"
                alt="Elektronik"
                width={160}
                height={100}
                className={`${LOGO_CLASSES} hidden hc:block`}
              />
            </>
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  )
}

export default Logo
