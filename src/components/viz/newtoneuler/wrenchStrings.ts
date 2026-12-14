import type { Locale } from "@/lib/i18n/config";

// UI strings of the two Newton–Euler widgets, in every supported locale
// (Record<Locale, …> makes a missing translation a type error). Math symbols are
// drawn by the components and are the same in both languages.

export interface LinkWrenchStrings {
  title: string;
  caption: string;
  nextLink: string;
  motion: string;
  centreOfMass: string;
  magnitude: string;
  angle: string;
  forget: string;
  reset: string;
  total: string;
  withoutTerm: string;
  error: string;
  description: (s: {
    fNext: string;
    fAngle: string;
    nNext: string;
    aC: string;
    aAngle: string;
    alpha: string;
    pc: string;
    F: string;
    f: string;
    N: string;
    pcF: string;
    pf: string;
    tau: string;
    dF: string;
    dNext: string;
  }) => string;
}

export interface ChainWrenchStrings {
  title: string;
  caption: string;
  links: string;
  joint: string;
  link: string;
  focus: string;
  gravityOn: string;
  gravityOff: string;
  reset: string;
  bars: string;
  description: (s: {
    n: number;
    gravity: boolean;
    state: string;
    focus: number;
    f: string;
    taus: string;
    split: string;
  }) => string;
}

export const linkWrenchStrings: Record<Locale, LinkWrenchStrings> = {
  en: {
    title: "One link on its own: where the joint torque comes from",
    caption:
      "Link i alone, with joint i on the left and joint i+1 on the right. Link i+1 pushes back with −fᵢ₊₁ (red, at joint i+1), and the link's acceleration a_C gives the inertial force Fᵢ = m a_C (dashed orange, at the centre of mass). The dotted lines are the lever arms from joint i, and the thin lines show the perpendicular distance to each line of action. The bars add the four parts of nᵢ; for a revolute joint about z, τᵢ = nᵢ. Gravity is left out (m = 2 kg, I = 0.1 kg·m²).",
    nextLink: "Next link",
    motion: "Link motion",
    centreOfMass: "Centre of mass",
    magnitude: "magnitude",
    angle: "angle",
    forget: "forget P_C × Fᵢ (pitfall 4)",
    reset: "Reset",
    total: "total",
    withoutTerm: "without P_C × Fᵢ",
    error: "error",
    description: (s) =>
      `One isolated link, joint i at the origin and joint i+1 at 1 m along x. ` +
      `Link i+1 receives f_{i+1} = ${s.fNext} N at ${s.fAngle}° and n_{i+1} = ${s.nNext} N·m. ` +
      `The centre of mass is at P_C = (${s.pc}) m and accelerates at ${s.aC} m/s² toward ${s.aAngle}°, with ω̇ = ${s.alpha} rad/s². ` +
      `Inertial force F_i = (${s.F}) N, lever arm ${s.dF} m from joint i; the force of the next link has lever arm ${s.dNext} m. ` +
      `Joint force f_i = (${s.f}) N. Moment about joint i: N_i = ${s.N}, n_{i+1} = ${s.nNext}, P_C × F_i = ${s.pcF}, ` +
      `P_{i+1} × f_{i+1} = ${s.pf}, total τ_i = ${s.tau} N·m.`,
  },
  pt: {
    title: "Um elo isolado: de onde vem o torque da junta",
    caption:
      "O elo i sozinho, com a junta i à esquerda e a junta i+1 à direita. O elo i+1 devolve −fᵢ₊₁ (vermelho, na junta i+1), e a aceleração a_C do elo dá a força inercial (inertial force) Fᵢ = m a_C (laranja tracejado, no centro de massa). As linhas pontilhadas são os braços de alavanca (lever arms) a partir da junta i, e as linhas finas mostram a distância perpendicular até a linha de ação de cada força. As barras somam as quatro parcelas de nᵢ; numa junta rotacional em torno de z, τᵢ = nᵢ. A gravidade fica de fora (m = 2 kg, I = 0,1 kg·m²).",
    nextLink: "Próximo elo",
    motion: "Movimento do elo",
    centreOfMass: "Centro de massa",
    magnitude: "módulo",
    angle: "ângulo",
    forget: "esquecer P_C × Fᵢ (erro comum 4)",
    reset: "Reiniciar",
    total: "total",
    withoutTerm: "sem P_C × Fᵢ",
    error: "erro",
    description: (s) =>
      `Um elo isolado, com a junta i na origem e a junta i+1 a 1 m ao longo de x. ` +
      `O elo i+1 recebe f_{i+1} = ${s.fNext} N a ${s.fAngle}° e n_{i+1} = ${s.nNext} N·m. ` +
      `O centro de massa está em P_C = (${s.pc}) m e acelera ${s.aC} m/s² na direção de ${s.aAngle}°, com ω̇ = ${s.alpha} rad/s². ` +
      `Força inercial F_i = (${s.F}) N, com braço de alavanca de ${s.dF} m até a junta i; a força do próximo elo tem braço de ${s.dNext} m. ` +
      `Força na junta f_i = (${s.f}) N. Momento em torno da junta i: N_i = ${s.N}, n_{i+1} = ${s.nNext}, P_C × F_i = ${s.pcF}, ` +
      `P_{i+1} × f_{i+1} = ${s.pf}, total τ_i = ${s.tau} N·m.`,
  },
};

export const chainWrenchStrings: Record<Locale, ChainWrenchStrings> = {
  en: {
    title: "A chain of links: what each link adds to the joints",
    caption:
      "Choose how many links the arm has and which joint to inspect. At that joint, the inertial forces Fₖ of the links after it (dashed, in each link's colour) add head to tail into the joint force fⱼ (red), and the dotted lever arms go to each centre of mass. The bars split every joint torque τⱼ into what each link adds, Nₖ + (P_Cₖ − Pⱼ) × Fₖ. With gravity on, Fₖ includes the weight (gravity trick). With two links and the initial values, this is the worked example.",
    links: "Links",
    joint: "joint",
    link: "link",
    focus: "Joint in focus",
    gravityOn: "gravity on",
    gravityOff: "gravity off",
    reset: "Reset",
    bars: "What each link adds to τⱼ (N·m)",
    description: (s) =>
      `A planar arm with ${s.n} link${s.n > 1 ? "s" : ""}, gravity ${s.gravity ? "on" : "off"}; ${s.state}. ` +
      `At joint ${s.focus}, the joint force is f = (${s.f}) N, the sum of the inertial forces of link ${s.focus} and the links after it. ` +
      `Joint torques: ${s.taus}. Contribution of each link to each joint torque: ${s.split}.`,
  },
  pt: {
    title: "Uma cadeia de elos: o que cada elo soma nas juntas",
    caption:
      "Escolha quantos elos o braço tem e qual junta observar. Nessa junta, as forças inerciais Fₖ dos elos que vêm depois dela (tracejadas, na cor de cada elo) se somam ponta a ponta na força da junta fⱼ (vermelho), e os braços de alavanca pontilhados vão até cada centro de massa. As barras dividem cada torque τⱼ no que cada elo soma, Nₖ + (P_Cₖ − Pⱼ) × Fₖ. Com a gravidade ligada, Fₖ inclui o peso (truque da gravidade, gravity trick). Com dois elos e os valores iniciais, é o exemplo resolvido.",
    links: "Elos",
    joint: "junta",
    link: "elo",
    focus: "Junta em foco",
    gravityOn: "gravidade ligada",
    gravityOff: "gravidade desligada",
    reset: "Reiniciar",
    bars: "O que cada elo soma em τⱼ (N·m)",
    description: (s) =>
      `Um braço planar com ${s.n} elo${s.n > 1 ? "s" : ""}, gravidade ${s.gravity ? "ligada" : "desligada"}; ${s.state}. ` +
      `Na junta ${s.focus}, a força é f = (${s.f}) N, a soma das forças inerciais do elo ${s.focus} e dos elos depois dele. ` +
      `Torques nas juntas: ${s.taus}. Contribuição de cada elo em cada torque: ${s.split}.`,
  },
};
