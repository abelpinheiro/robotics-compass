import type { Metadata } from "next";
import { toLocale } from "@/lib/i18n/config";
import { localeAlternates } from "@/lib/i18n/routing";
import PlaygroundEmbed from "@/components/playground/PlaygroundEmbed";
import { playgroundStrings } from "@/components/playground/strings";

type Params = Promise<{ lang: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const locale = toLocale((await params).lang);
  return {
    title: "Playground",
    description: playgroundStrings[locale].metaDescription,
    alternates: localeAlternates(locale, "/playground"),
  };
}

// A dedicated dark-themed simulator page (Golden rule 2 reserves the dark theme
// for playground pages). Rendered as a full-screen overlay by the client
// component, so it sits above the light reading shell.
export default function PlaygroundPage() {
  return <PlaygroundEmbed />;
}
