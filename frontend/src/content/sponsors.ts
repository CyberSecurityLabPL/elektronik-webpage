export interface Sponsor {
  name: string
  url: string
  /** Logo on a light background (sponsors page). */
  logo: string
  /** Optional variant for the dark footer, when the regular logo doesn't work there. */
  footerLogo?: string
}

export const sponsors: Sponsor[] = [
  {
    name: "Ekoenergetyka",
    logo: "/assets/sponsors/ekoenergetka.svg",
    url: "https://ekoenergetyka.com.pl/",
  },
  {
    name: "Seco/Warwick",
    logo: "/assets/sponsors/seco.svg",
    url: "https://www.secowarwick.com/",
  },
  {
    name: "Hertz Systems",
    logo: "/assets/sponsors/hertz.svg",
    url: "https://hertzsystems.com/",
  },
  {
    name: "Gedia Poland",
    logo: "/assets/sponsors/gedia.svg",
    url: "https://www.gedia.com/pl/",
  },
  {
    name: "KSC",
    logo: "/assets/sponsors/ksc.svg",
    url: "https://www.ksc-automation.eu/",
  },
  {
    name: "Swiss Krono",
    logo: "/assets/sponsors/swiss.svg",
    url: "https://www.swisskrono.pl/",
  },
  {
    name: "ESA",
    logo: "/assets/sponsors/esa.svg",
    url: "https://www.esa.int/",
  },
  {
    name: "BHP Ex",
    logo: "/assets/sponsors/bhpex.svg",
    footerLogo: "/assets/sponsors/bhpexFooter.svg",
    url: "https://bhpex.pl/",
  },
]
