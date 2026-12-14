"use client";

import dynamic from "next/dynamic";
import { VizLoading } from "@/components/viz/inertia/VizLoading";

// Client-only and lazy-loaded (Golden rule 6).
const LagrangeChainViz = dynamic(() => import("./LagrangeChainViz"), { ssr: false, loading: () => <VizLoading /> });

export default function LagrangeChainVizEmbed() {
  return <LagrangeChainViz />;
}
