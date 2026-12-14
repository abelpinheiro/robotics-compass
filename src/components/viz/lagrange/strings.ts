import type { Locale } from "@/lib/i18n/config";

// UI strings of the Lagrangian chain widget, in every supported locale
// (Record<Locale, …> makes a missing translation a type error).

export interface LagrangeChainStrings {
  title: string;
  caption: string;
  links: string;
  joint: string;
  link: string;
  gravityOn: string;
  gravityOff: string;
  reset: string;
  energies: string;
  total: string;
  massMatrix: string;
  bars: string;
  inertial: string;
  velocity: string;
  gravity: string;
  description: (s: {
    n: number;
    gravity: boolean;
    state: string;
    energies: string;
    T: string;
    U: string;
    L: string;
    M: string;
    split: string;
  }) => string;
}

export const lagrangeChainStrings: Record<Locale, LagrangeChainStrings> = {
  en: {
    title: "The same arm, through its energies",
    caption:
      "The arm of the Newton–Euler widget, now without any internal force. The blue arrows are the velocities v_Cₖ of the centres of mass, which make up the kinetic energy T; the dotted green lines are the heights of the centres of mass above the base, which make up the potential energy U. The table adds the energy of each link and shows the mass matrix M(q). The bars split each joint torque τⱼ into M q̈ (inertia), C q̇ (centrifugal and Coriolis) and g(q) (gravity). With two links and the initial values, this is the worked example, and the torques are the same as with Newton–Euler.",
    links: "Links",
    joint: "joint",
    link: "link",
    gravityOn: "gravity on",
    gravityOff: "gravity off",
    reset: "Reset",
    energies: "Energy of each link (J)",
    total: "total",
    massMatrix: "Mass matrix",
    bars: "Parts of each joint torque τⱼ (N·m)",
    inertial: "M q̈",
    velocity: "C q̇",
    gravity: "g(q)",
    description: (s) =>
      `A planar arm with ${s.n} link${s.n > 1 ? "s" : ""}, gravity ${s.gravity ? "on" : "off"}; ${s.state}. ` +
      `Energy of each link: ${s.energies}. Kinetic energy T = ${s.T} J, potential energy U = ${s.U} J, Lagrangian L = T − U = ${s.L} J. ` +
      `Mass matrix M(q) = ${s.M}. Joint torques, split into M q̈ + C q̇ + g(q): ${s.split}.`,
  },
  pt: {
    title: "O mesmo braço, pelas energias",
    caption:
      "O braço do widget de Newton–Euler, agora sem nenhuma força interna. As setas azuis são as velocidades v_Cₖ dos centros de massa, que formam a energia cinética (kinetic energy) T; as linhas verdes pontilhadas são as alturas dos centros de massa acima da base, que formam a energia potencial (potential energy) U. A tabela soma a energia de cada elo e mostra a matriz de massa (mass matrix) M(q). As barras dividem cada torque τⱼ em M q̈ (inércia), C q̇ (centrífugo e Coriolis) e g(q) (gravidade). Com dois elos e os valores iniciais, é o exemplo resolvido, e os torques são os mesmos de Newton–Euler.",
    links: "Elos",
    joint: "junta",
    link: "elo",
    gravityOn: "gravidade ligada",
    gravityOff: "gravidade desligada",
    reset: "Reiniciar",
    energies: "Energia de cada elo (J)",
    total: "total",
    massMatrix: "Matriz de massa",
    bars: "Parcelas de cada torque τⱼ (N·m)",
    inertial: "M q̈",
    velocity: "C q̇",
    gravity: "g(q)",
    description: (s) =>
      `Um braço planar com ${s.n} elo${s.n > 1 ? "s" : ""}, gravidade ${s.gravity ? "ligada" : "desligada"}; ${s.state}. ` +
      `Energia de cada elo: ${s.energies}. Energia cinética T = ${s.T} J, energia potencial U = ${s.U} J, lagrangiana L = T − U = ${s.L} J. ` +
      `Matriz de massa M(q) = ${s.M}. Torques nas juntas, divididos em M q̈ + C q̇ + g(q): ${s.split}.`,
  },
};
