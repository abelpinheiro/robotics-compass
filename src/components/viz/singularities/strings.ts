import type { Locale } from "@/lib/i18n/config";

// Labels drawn inside the singularities 3D scene, in every supported locale
// (Record<Locale, …> makes a missing translation a type error). The scene sits
// inside an R3F <Canvas>, so callers pass the locale in as a prop.

export interface SingularitiesSceneStrings {
  outerBoundary: string;
  innerBoundary: string;
  wristCentre: string;
}

export const singularitiesSceneStrings: Record<Locale, SingularitiesSceneStrings> = {
  en: {
    outerBoundary: "outer boundary · θ₂=0",
    innerBoundary: "inner boundary · θ₂=π",
    wristCentre: "wrist centre",
  },
  pt: {
    outerBoundary: "fronteira externa · θ₂=0",
    innerBoundary: "fronteira interna · θ₂=π",
    wristCentre: "centro do punho",
  },
};
