"use client"

import { Button } from "@/components/ui/button"
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"
import { FieldErrors, Resolver, useForm } from "react-hook-form"
import { z } from "zod"
import { Textarea } from "./ui/textarea"

// The message is passed to the mail client in a `mailto:` URL, which some
// clients truncate when it gets very long.
const MAX_LENGTH = 1500

const formSchema = z.object({
  title: z.string().trim().min(1, {
    message: "Wpisz tytuł wiadomości",
  }),
  content: z
    .string()
    .trim()
    .min(10, {
      message: "Za krótka wiadomość. Wpisz co najmniej 10 znaków",
    })
    .max(MAX_LENGTH, {
      message: `Za długa wiadomość. Wpisz maksymalnie ${MAX_LENGTH} znaków`,
    }),
})

type ContactFormValues = z.infer<typeof formSchema>

const contactFormResolver: Resolver<ContactFormValues> = async (values) => {
  const result = formSchema.safeParse(values)

  if (result.success) {
    return {
      values: result.data,
      errors: {},
    }
  }

  const errors: FieldErrors<ContactFormValues> = {}

  for (const issue of result.error.issues) {
    const fieldName = issue.path[0]

    if (
      typeof fieldName === "string" &&
      fieldName in formSchema.shape &&
      !errors[fieldName as keyof ContactFormValues]
    ) {
      errors[fieldName as keyof ContactFormValues] = {
        type: issue.code,
        message: issue.message,
      }
    }
  }

  return {
    values: {},
    errors,
  }
}

/**
 * There is no backend for sending e-mails – the form opens the visitor's
 * mail client with the subject and message filled in.
 */
export function ContactForm({
  email,
  className,
}: {
  email: string
  className?: string
}) {
  const form = useForm<ContactFormValues>({
    resolver: contactFormResolver,
    defaultValues: {
      title: "",
      content: "",
    },
  })

  function onSubmit(values: ContactFormValues) {
    // encodeURIComponent, not URLSearchParams: mail clients show "+" literally.
    const subject = encodeURIComponent(values.title)
    const body = encodeURIComponent(values.content)

    window.location.assign(`mailto:${email}?subject=${subject}&body=${body}`)
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className={cn(className)}>
        <FormField
          control={form.control}
          name="title"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Tytuł:</FormLabel>
              <FormControl>
                <Input placeholder="Wpisz tytuł wiadomości" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="content"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Treść:</FormLabel>
              <FormControl>
                <Textarea
                  placeholder="Napisz do nas..."
                  className="h-64 resize-none"
                  {...field}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <Button type="submit" className="w-full">
          Wyślij
        </Button>
      </form>
    </Form>
  )
}
