"use client";

import dynamic from "next/dynamic";
import { useLocale } from "@/lib/i18n/LocaleProvider";
import { playgroundStrings } from "./strings";

// Client-only + lazy: the playground drives a three.js scene, which needs
// `window` (Golden rule 6). A full-screen dark loading state avoids a
// light-shell flash before the simulator mounts.
const RobotPlayground = dynamic(() => import("./RobotPlayground"), {
  ssr: false,
  loading: PlaygroundLoading,
});

function PlaygroundLoading() {
  const { locale } = useLocale();
  return (
    <div
      data-theme="dark"
      className="theme-dark fixed inset-0 z-40 grid place-items-center bg-background text-sm text-muted"
    >
      {playgroundStrings[locale].loading}
    </div>
  );
}

export default function PlaygroundEmbed() {
  return <RobotPlayground />;
}
