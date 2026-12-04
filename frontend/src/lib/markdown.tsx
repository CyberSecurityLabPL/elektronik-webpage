import "server-only"

import ReactMarkdown, { type Options } from "react-markdown"
import rehypeRaw from "rehype-raw"
import rehypeSanitize, { defaultSchema } from "rehype-sanitize"
import remarkGfm from "remark-gfm"
import { getStrapiAssetUrl } from "./strapi-assets"
import { cn } from "./utils"

// Kept apart from `utils.tsx`: the Markdown/HTML pipeline is large, and
// client components import `cn` from utils – it must never reach the browser.

/**
 * Raw HTML from the CMS is allowed (tables, colours, …) but sanitised, so an
 * editor account can't inject scripts or event handlers into the site.
 */
const sanitizeSchema = {
  ...defaultSchema,
  tagNames: [...(defaultSchema.tagNames ?? []), "u", "colgroup", "col"],
  attributes: {
    ...defaultSchema.attributes,
    "*": [...(defaultSchema.attributes?.["*"] ?? []), "className", "style"],
    th: [...(defaultSchema.attributes?.th ?? []), "scope"],
    col: ["span", "width", "style"],
  },
}

export function renderMarkdown(markdown: string, options?: Readonly<Options>) {
  const markdownTableComponents: Options["components"] = {
    table: ({ className, children, ...props }) => (
      <div className="not-prose my-6 w-full overflow-x-auto border border-zinc-200 hc:border-zinc-600">
        <table
          className={cn(
            "w-full table-fixed border-collapse text-sm text-zinc-700 hc:text-foreground",
            className
          )}
          {...props}
        >
          {children}
        </table>
      </div>
    ),
    thead: ({ className, children, ...props }) => (
      <thead
        className={cn(
          "border-b border-zinc-200 bg-zinc-100 hc:border-zinc-600 hc:bg-zinc-800",
          className
        )}
        {...props}
      >
        {children}
      </thead>
    ),
    tbody: ({ className, children, ...props }) => (
      <tbody
        className={cn(
          "bg-white hc:bg-black [&_tr:nth-child(even)]:bg-zinc-50 hc:[&_tr:nth-child(even)]:bg-background-muted",
          className
        )}
        {...props}
      >
        {children}
      </tbody>
    ),
    tr: ({ className, children, ...props }) => (
      <tr
        className={cn(
          "border-b border-zinc-200 last:border-b-0 hc:border-zinc-600",
          className
        )}
        {...props}
      >
        {children}
      </tr>
    ),
    th: ({ className, children, ...props }) => (
      <th
        className={cn(
          "break-words px-4 py-2 text-left align-top text-sm font-semibold text-zinc-900 hc:text-white",
          className
        )}
        {...props}
      >
        {children}
      </th>
    ),
    td: ({ className, children, ...props }) => (
      <td
        className={cn(
          "break-words px-4 py-2 align-top text-zinc-700 hc:text-foreground",
          className
        )}
        {...props}
      >
        {children}
      </td>
    ),
  }

  const imagesFolder = "uploads"
  const imageBlockRegex = /\!\[(.*?)\]\((.*?)\/uploads\/(.*?)\)/g

  const formattedMarkdown = markdown.replace(
    imageBlockRegex,
    (...fragments: string[]) => {
      const [, alt, , image] = fragments

      return `![${alt}](${getStrapiAssetUrl(`/${imagesFolder}/${image}`)})`
    }
  )

  const { components: optionComponents, ...restOptions } = options ?? {}

  return (
    <ReactMarkdown
      rehypePlugins={[rehypeRaw, [rehypeSanitize, sanitizeSchema]]}
      remarkPlugins={[remarkGfm]}
      {...restOptions}
      components={{
        ...markdownTableComponents,
        ...optionComponents,
      }}
    >
      {formattedMarkdown}
    </ReactMarkdown>
  )
}
