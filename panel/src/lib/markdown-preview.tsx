import ReactMarkdown from "react-markdown"
import rehypeRaw from "rehype-raw"
import rehypeSanitize, { defaultSchema } from "rehype-sanitize"
import remarkGfm from "remark-gfm"

const sanitizeSchema = {
  ...defaultSchema,
  tagNames: [...(defaultSchema.tagNames ?? []), "u", "colgroup", "col"],
  attributes: {
    ...defaultSchema.attributes,
    div: [...(defaultSchema.attributes?.div ?? []), "align"],
    p: [...(defaultSchema.attributes?.p ?? []), "align"],
    th: [...(defaultSchema.attributes?.th ?? []), "scope"],
    col: ["span", "width"],
  },
}

export function formatMarkdownForPreview(
  markdown: string,
  basePath = "/panel"
): string {
  const prefix = basePath.replace(/\/+$/, "")
  return markdown.replace(
    /!\[(.*?)\]\(([^)]*?)\/uploads\/([^)]+?)\)/g,
    (match, alt: string, _host: string, file: string) => {
      if (file.includes("..") || file.includes("\\") || /%2e|%5c/i.test(file)) {
        return match
      }
      return `![${alt}](${prefix}/cms/uploads/${file})`
    }
  )
}

export function MarkdownPreview({
  markdown,
  basePath = "/panel",
}: {
  markdown: string
  basePath?: string
}) {
  const formatted = formatMarkdownForPreview(markdown, basePath)
  return (
    <div className="prose prose-slate max-w-none prose-headings:text-slate-900 prose-a:text-brand prose-img:rounded-lg">
      <ReactMarkdown
        rehypePlugins={[rehypeRaw, [rehypeSanitize, sanitizeSchema]]}
        remarkPlugins={[remarkGfm]}
        components={{
          table: ({ children, ...props }) => (
            <div className="not-prose my-4 w-full overflow-x-auto rounded-lg border border-slate-200">
              <table
                className="w-full border-collapse text-sm text-slate-700"
                {...props}
              >
                {children}
              </table>
            </div>
          ),
          thead: ({ children, ...props }) => (
            <thead
              className="border-b border-slate-200 bg-slate-100 text-slate-900"
              {...props}
            >
              {children}
            </thead>
          ),
          tr: ({ children, ...props }) => (
            <tr
              className="border-b border-slate-200 last:border-b-0 even:bg-slate-50"
              {...props}
            >
              {children}
            </tr>
          ),
          th: ({ children, ...props }) => (
            <th
              className="px-3 py-2 text-left font-semibold text-slate-900"
              {...props}
            >
              {children}
            </th>
          ),
          td: ({ children, ...props }) => (
            <td className="px-3 py-2 align-top text-slate-700" {...props}>
              {children}
            </td>
          ),
          div: ({
            children,
            ...props
          }: React.HTMLAttributes<HTMLDivElement> & { align?: string }) => {
            const { align, ...rest } = props
            const alignClass =
              align === "right"
                ? "text-right"
                : align === "center"
                  ? "text-center"
                  : ""
            return (
              <div className={alignClass || undefined} {...rest}>
                {children}
              </div>
            )
          },
        }}
      >
        {formatted}
      </ReactMarkdown>
    </div>
  )
}
