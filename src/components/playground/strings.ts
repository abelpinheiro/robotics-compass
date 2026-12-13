import type { Locale } from "@/lib/i18n/config";

// UI strings for the robot playground, in every supported locale
// (Record<Locale, …> makes a missing translation a type error).

/** The singularity families the playground names, for presets and the alert badge. */
export type SingularityKind = "wrist" | "elbow" | "shoulder" | "stretched" | "boundary" | "outerBoundary" | "innerBoundary" | "rankLoss";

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
  back: string;
  /** the "Layers" checkbox group and its items */
  layers: string;
  frames: string;
  forwardKinematics: string;
  theory: string;
  eePosition: string;
  /** the base-to-frame transform toggle; `target` names the frame ("6", "T") */
  fullTransform: (target: string) => string;
  transformAria: (target: string) => string;
  framesNote: (n: number) => string;
  scaraFramesNote: string;
  customRobot: string;
  customFooter: (n: number) => string;
  customFramesNote: (n: number) => string;
  /** which Jacobian w is taken over for the custom robot */
  measure: { linear: string; full: string };
  dh: {
    title: string;
    convention: string;
    formula: string;
    caption: string;
    type: string;
    revolute: string;
    prismatic: string;
    actions: string;
    toolShort: string;
    field: (name: string, row: string) => string;
    remove: (i: number) => string;
    legend: string;
    add: string;
    restore: string;
    max: (n: number) => string;
  };
  /** text alternative of the 3D scene */
  sceneAlt: (a: { robot: string; joints: string; ee: string; w: string; singular: string | null; layers: string }) => string;
  plot: {
    label: string;
    position: string;
    velocity: string;
    acceleration: string;
    derivativesHint: string;
    pause: string;
    resume: string;
    jointsTrack: string;
    prismaticTrack: string;
    manipulabilityTrack: string;
    seconds: (n: number) => string;
    summary: (channels: string) => string;
    channel: (label: string, min: string, max: string, last: string) => string;
    empty: string;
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
      rankLoss: "Rank loss",
    },
    alerts: {
      wrist: "wrist singularity",
      elbow: "elbow singularity",
      shoulder: "shoulder/boundary singularity",
      stretched: "stretched (boundary)",
      boundary: "boundary singularity",
      outerBoundary: "outer boundary (θ₂ = 0)",
      innerBoundary: "inner boundary (θ₂ = π)",
      rankLoss: "rank loss (w ≈ 0)",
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
    back: "Back to Robotics Compass",
    layers: "Layers",
    frames: "Frames",
    forwardKinematics: "Forward kinematics",
    theory: "See the theory",
    eePosition: "End-effector position",
    fullTransform: (target) => `Full transform {0} → {${target}}`,
    transformAria: (target) => `Homogeneous transform from the base frame {0} to frame {${target}}`,
    framesNote: (n) => `Frames {1}…{${n}} are the URDF link frames (x, y, z), not Craig's DH frames.`,
    scaraFramesNote: "The SCARA scene does not draw frames yet.",
    customRobot: "My robot (DH)",
    customFooter: (n) => `My robot · ${n} ${n === 1 ? "joint" : "joints"} · modified DH (Craig)`,
    customFramesNote: (n) => `Frames {1}…{${n}} and the tool frame {T} are the modified DH (Craig) frames of the table.`,
    measure: {
      linear: "With fewer than six joints, w is taken over the linear Jacobian Jᵥ (3×n).",
      full: "With six joints or more, w is taken over the full Jacobian J (6×n).",
    },
    dh: {
      title: "DH table",
      convention: "Modified DH (Craig)",
      formula: "ⁱ⁻¹ᵢT = Rotₓ(αᵢ₋₁)·Transₓ(aᵢ₋₁)·Rot_z(θᵢ)·Trans_z(dᵢ)",
      caption: "Modified DH table of the robot, one row per joint plus the tool row T",
      type: "Type",
      revolute: "Revolute",
      prismatic: "Prismatic",
      actions: "Actions",
      toolShort: "tool",
      field: (name, row) => `${name}, row ${row}`,
      remove: (i) => `Remove joint ${i}`,
      legend: "* the joint variable, moved in the Joints card. R = revolute, P = prismatic.",
      add: "+ Add joint",
      restore: "Restore example",
      max: (n) => `up to ${n} joints`,
    },
    sceneAlt: ({ robot, joints, ee, w, singular, layers }) =>
      `3D view of the ${robot}. Joints: ${joints}. End effector at ${ee}. Manipulability w = ${w}.` +
      (singular ? ` Singular pose: ${singular}.` : "") +
      (layers ? ` Shown: ${layers}.` : ""),
    plot: {
      label: "Time plot",
      position: "Position",
      velocity: "Velocity",
      acceleration: "Acceleration",
      derivativesHint: "Velocity and acceleration come with the Trajectory mode.",
      pause: "Pause",
      resume: "Resume",
      jointsTrack: "Joints (°)",
      prismaticTrack: "Prismatic (m)",
      manipulabilityTrack: "w",
      seconds: (n) => `${String(n).replace("-", "−")} s`,
      summary: (channels) => `Recorded over the last 10 s. ${channels}`,
      channel: (label, min, max, last) => `${label}: from ${min} to ${max}, now ${last}.`,
      empty: "Nothing recorded yet.",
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
      rankLoss: "Perda de posto",
    },
    alerts: {
      wrist: "singularidade do punho",
      elbow: "singularidade do cotovelo",
      shoulder: "singularidade do ombro/fronteira",
      stretched: "esticado (fronteira)",
      boundary: "singularidade de fronteira",
      outerBoundary: "fronteira externa (θ₂ = 0)",
      innerBoundary: "fronteira interna (θ₂ = π)",
      rankLoss: "perda de posto (rank loss, w ≈ 0)",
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
    back: "Voltar ao Robotics Compass",
    layers: "Camadas",
    frames: "Frames",
    forwardKinematics: "Cinemática direta (forward kinematics)",
    theory: "Ver a teoria",
    eePosition: "Posição do efetuador (end effector)",
    fullTransform: (target) => `Transformação completa {0} → {${target}}`,
    transformAria: (target) => `Transformação homogênea do frame da base {0} ao frame {${target}}`,
    framesNote: (n) => `Os frames {1}…{${n}} são os frames dos elos do URDF (x, y, z), não os frames DH de Craig.`,
    scaraFramesNote: "A cena do SCARA ainda não desenha frames.",
    customRobot: "Meu robô (DH)",
    customFooter: (n) => `Meu robô · ${n} ${n === 1 ? "junta" : "juntas"} · DH modificada (Craig)`,
    customFramesNote: (n) => `Os frames {1}…{${n}} e o frame da ferramenta {T} são os frames DH modificados (Craig) da tabela.`,
    measure: {
      linear: "Com menos de seis juntas, w é calculado sobre o Jacobiano linear Jᵥ (3×n).",
      full: "Com seis juntas ou mais, w é calculado sobre o Jacobiano completo J (6×n).",
    },
    dh: {
      title: "Tabela DH",
      convention: "DH modificada (Craig)",
      formula: "ⁱ⁻¹ᵢT = Rotₓ(αᵢ₋₁)·Transₓ(aᵢ₋₁)·Rot_z(θᵢ)·Trans_z(dᵢ)",
      caption: "Tabela DH modificada do robô, uma linha por junta mais a linha T da ferramenta",
      type: "Tipo",
      revolute: "Rotativa (revolute)",
      prismatic: "Prismática (prismatic)",
      actions: "Ações",
      toolShort: "ferr.",
      field: (name, row) => `${name}, linha ${row}`,
      remove: (i) => `Remover junta ${i}`,
      legend: "* variável da junta, movida no card Juntas. R = rotativa (revolute), P = prismática (prismatic).",
      add: "+ Adicionar junta",
      restore: "Restaurar exemplo",
      max: (n) => `até ${n} juntas`,
    },
    sceneAlt: ({ robot, joints, ee, w, singular, layers }) =>
      `Vista 3D do ${robot}. Juntas: ${joints}. Efetuador (end effector) em ${ee}. Manipulabilidade (manipulability) w = ${w}.` +
      (singular ? ` Pose singular: ${singular}.` : "") +
      (layers ? ` Visível: ${layers}.` : ""),
    plot: {
      label: "Gráfico no tempo",
      position: "Posição",
      velocity: "Velocidade",
      acceleration: "Aceleração",
      derivativesHint: "Velocidade e aceleração chegam com o modo Trajetória (trajectory).",
      pause: "Pausar",
      resume: "Retomar",
      jointsTrack: "Juntas (°)",
      prismaticTrack: "Prismáticas (m)",
      manipulabilityTrack: "w",
      seconds: (n) => `${String(n).replace("-", "−")} s`,
      summary: (channels) => `Registro dos últimos 10 s. ${channels}`,
      channel: (label, min, max, last) => `${label}: de ${min} a ${max}, agora ${last}.`,
      empty: "Nada registrado ainda.",
    },
  },
};

/** A frame number as Unicode subscript digits (⁰T₆). */
export function sub(n: number): string {
  return String(n).replace(/\d/g, (d) => "₀₁₂₃₄₅₆₇₈₉"[Number(d)]);
}

/** Fixed decimals, no negative zero, decimal comma in Portuguese. */
export function formatFixed(value: number, decimals: number, locale: Locale): string {
  const v = Math.abs(value) < 0.5 * 10 ** -decimals ? 0 : value;
  const s = v.toFixed(decimals);
  return locale === "pt" ? s.replace(".", ",") : s;
}
