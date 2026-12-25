import { PropsWithChildren } from "react"

const PageWrapper = ({ children }: PropsWithChildren) => (
  <div className="relative z-0 flex w-full flex-col items-center">
    {children}
  </div>
)

export default PageWrapper
