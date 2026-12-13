import type { Locale } from "@/lib/i18n/config";

// UI strings for the robot playground, in every supported locale
// (Record<Locale, …> makes a missing translation a type error).

/** The singularity families the playground names, for presets and the alert badge. */
export type SingularityKind = "wrist" | "elbow" | "shoulder" | "stretched" | "boundary" | "outerBoundary" | "innerBoundary";

export interface PlaygroundStrings {
  /** page metadata */
  metaDescription: string;
  /** the h1 in the simulator header */
  title: string;
  robotGroup: string;
  loading: string;
  manipulability: string;
  joints: string;
  randomPose: string;
  reset: string;
  ellipsoid: string;
  map: string;
  manipulabilityMap: string;
  /** the alert badge shown at a singular pose */
  singular: (kind: string) => string;
  /** preset buttons */
  presets: Record<SingularityKind, string>;
  /** names in the alert badge */
  alerts: Record<SingularityKind, string>;
  footers: { ur20: string; kuka: string; iiwa: string; scara: string };
  help: string;
  heatmap: {
    over: string;
    xJoint: string;
    yJoint: string;
    caption: (xJoint: string, yJoint: string) => string;
  };
}

export const playgroundStrings: Record<Locale, PlaygroundStrings> = {
  en: {
    metaDescription:
      "A free-roam robot-arm simulator: pose a 6-DOF or SCARA manipulator and watch its forward kinematics, Jacobian manipulability, and singularities in real time.",
    title: "Robot playground",
    robotGroup: "Robot",
    loading: "Loading simulator…",
    manipulability: "Manipulability",
    joints: "Joints",
    randomPose: "Random pose",
    reset: "Reset",
    ellipsoid: "Ellipsoid",
    map: "Map",
    manipulabilityMap: "Manipulability map",
    singular: (kind) => `⚠ SINGULAR — ${kind}`,
    presets: {
      wrist: "Wrist singularity",
      elbow: "Elbow singularity",
      shoulder: "Shoulder singularity",
      stretched: "Stretched (boundary)",
      boundary: "Boundary singularity",
      outerBoundary: "θ₂ = 0",
      innerBoundary: "θ₂ = π",
    },
    alerts: {
      wrist: "wrist singularity",
      elbow: "elbow singularity",
      shoulder: "shoulder/boundary singularity",
      stretched: "stretched (boundary)",
      boundary: "boundary singularity",
      outerBoundary: "outer boundary (θ₂ = 0)",
      innerBoundary: "inner boundary (θ₂ = π)",
    },
    footers: {
      ur20: "Universal Robots UR20 · official mesh",
      kuka: "KUKA KR6 R900 sixx · official mesh",
      iiwa: "KUKA LBR iiwa 14 R820 · official mesh (7-DOF)",
      scara: "SCARA (2R + prismatic)",
    },
    help:
      "Drag the joints to pose the arm; orbit/zoom the scene with the mouse. The Yoshikawa manipulability index w falls to 0 at a singularity — use the presets to reach each one.",
    heatmap: {
      over: "w over",
      xJoint: "heatmap x joint",
      yJoint: "heatmap y joint",
      caption: (x, y) =>
        `Bright = dexterous; dark curves are singularities (w → 0). Others held at the current pose; ⌖ marks it. Axes: ${x} (x) × ${y} (y), −180°…180°.`,
    },
  },
  pt: {
    metaDescription:
      "Um simulador livre de braços robóticos: posicione um manipulador de 6 graus de liberdade ou um SCARA e acompanhe em tempo real a cinemática direta (forward kinematics), a manipulabilidade (manipulability) do Jacobiano e as singularidades (singularities).",
    title: "Playground de robôs",
    robotGroup: "Robô",
    loading: "Carregando o simulador…",
    manipulability: "Manipulabilidade",
    joints: "Juntas",
    randomPose: "Pose aleatória",
    reset: "Redefinir",
    ellipsoid: "Elipsoide",
    map: "Mapa",
    manipulabilityMap: "Mapa de manipulabilidade",
    singular: (kind) => `⚠ SINGULAR — ${kind}`,
    presets: {
      wrist: "Singularidade do punho",
      elbow: "Singularidade do cotovelo",
      shoulder: "Singularidade do ombro",
      stretched: "Esticado (fronteira)",
      boundary: "Singularidade de fronteira",
      outerBoundary: "θ₂ = 0",
      innerBoundary: "θ₂ = π",
    },
    alerts: {
      wrist: "singularidade do punho",
      elbow: "singularidade do cotovelo",
      shoulder: "singularidade do ombro/fronteira",
      stretched: "esticado (fronteira)",
      boundary: "singularidade de fronteira",
      outerBoundary: "fronteira externa (θ₂ = 0)",
      innerBoundary: "fronteira interna (θ₂ = π)",
    },
    footers: {
      ur20: "Universal Robots UR20 · malha oficial",
      kuka: "KUKA KR6 R900 sixx · malha oficial",
      iiwa: "KUKA LBR iiwa 14 R820 · malha oficial (7 graus de liberdade)",
      scara: "SCARA (2R + prismática)",
    },
    help:
      "Arraste as juntas para posicionar o braço; gire e aproxime a cena com o mouse. O índice de manipulabilidade (manipulability index) de Yoshikawa, w, cai a 0 numa singularidade (singularity) — use os atalhos para chegar a cada uma.",
    heatmap: {
      over: "w sobre",
      xJoint: "junta do eixo x do mapa",
      yJoint: "junta do eixo y do mapa",
      caption: (x, y) =>
        `Claro = alta destreza; as curvas escuras são singularidades (w → 0). As demais juntas ficam na pose atual, marcada por ⌖. Eixos: ${x} (x) × ${y} (y), −180°…180°.`,
    },
  },
};

/** Fixed decimals, no negative zero, decimal comma in Portuguese. */
export function formatFixed(value: number, decimals: number, locale: Locale): string {
  const v = Math.abs(value) < 0.5 * 10 ** -decimals ? 0 : value;
  const s = v.toFixed(decimals);
  return locale === "pt" ? s.replace(".", ",") : s;
}
