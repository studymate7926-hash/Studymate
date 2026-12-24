export interface FormulaEntry {
  id: string;
  category:
    | 'Mathematics'
    | 'Physics'
    | 'Engineering Fundamentals'
    | 'Electrical Fundamentals'
    | 'Mechanics'
    | 'Materials Science';
  name: string;
  formula: string;
  symbols: string;
  units: string;
  example: string;
}

export const FORMULA_LIBRARY: FormulaEntry[] = [
  {
    id: 'math-quad',
    category: 'Mathematics',
    name: 'Quadratic Formula',
    formula: 'x = (-b ± √(b² - 4ac)) / (2a)',
    symbols: 'a, b, c = coefficients of ax² + bx + c = 0; x = roots',
    units: 'Dimensionless (or matches problem variable)',
    example: 'For x² - 5x + 6 = 0: x = (5 ± √(25 - 24)) / 2 → x = 3 or x = 2.',
  },
  {
    id: 'math-euler',
    category: 'Mathematics',
    name: 'Integration by Parts',
    formula: '∫ u dv = uv - ∫ v du',
    symbols: 'u = differentiable function; dv = integrable differential',
    units: 'Matches integrand units',
    example: 'For ∫ x eˣ dx: let u = x, dv = eˣ dx → x eˣ - ∫ eˣ dx = eˣ(x - 1) + C.',
  },
  {
    id: 'phys-kinematics',
    category: 'Physics',
    name: 'Uniformly Accelerated Motion',
    formula: 's = ut + ½at²',
    symbols: 's = displacement, u = initial velocity, a = acceleration, t = time',
    units: 's (m), u (m/s), a (m/s²), t (s)',
    example: 'If u = 2 m/s, a = 3 m/s², t = 4 s: s = (2)(4) + 0.5(3)(16) = 32 m.',
  },
  {
    id: 'phys-kinetic',
    category: 'Physics',
    name: 'Kinetic Energy',
    formula: 'Ek = ½mv²',
    symbols: 'Ek = kinetic energy, m = mass, v = velocity',
    units: 'Ek (J), m (kg), v (m/s)',
    example: 'A 2 kg object moving at 5 m/s has Ek = 0.5 × 2 × 25 = 25 J.',
  },
  {
    id: 'eng-thermo',
    category: 'Engineering Fundamentals',
    name: 'First Law of Thermodynamics (Closed System)',
    formula: 'ΔU = Q - W',
    symbols: 'ΔU = change in internal energy, Q = heat added, W = work done by system',
    units: 'ΔU, Q, W in Joules (J) or kJ',
    example: 'If 500 J of heat enters a piston and it does 180 J of work, ΔU = 500 - 180 = 320 J.',
  },
  {
    id: 'eng-reynolds',
    category: 'Engineering Fundamentals',
    name: 'Reynolds Number',
    formula: 'Re = (ρvD) / μ',
    symbols: 'ρ = fluid density, v = flow velocity, D = characteristic diameter, μ = dynamic viscosity',
    units: 'Re is dimensionless; ρ (kg/m³), v (m/s), D (m), μ (Pa·s)',
    example: 'Water (ρ=1000, μ=0.001) at 1 m/s in a 0.05 m pipe: Re = (1000×1×0.05)/0.001 = 50,000 (turbulent).',
  },
  {
    id: 'elec-ohm',
    category: 'Electrical Fundamentals',
    name: "Ohm's Law",
    formula: 'V = I · R',
    symbols: 'V = voltage, I = electric current, R = resistance',
    units: 'V (Volts, V), I (Amperes, A), R (Ohms, Ω)',
    example: 'A 12 V battery across a 4 Ω resistor drives I = 12 / 4 = 3 A.',
  },
  {
    id: 'elec-power',
    category: 'Electrical Fundamentals',
    name: 'Electrical Power',
    formula: 'P = V · I = I²R = V² / R',
    symbols: 'P = power, V = voltage, I = current, R = resistance',
    units: 'P (Watts, W), V (V), I (A), R (Ω)',
    example: 'A 2 A current through a 10 Ω heater dissipates P = 2² × 10 = 40 W.',
  },
  {
    id: 'mech-stress',
    category: 'Mechanics',
    name: 'Normal Axial Stress',
    formula: 'σ = F / A',
    symbols: 'σ = normal stress, F = axial force, A = cross-sectional area',
    units: 'σ (Pa or N/m²), F (N), A (m²)',
    example: 'A 10,000 N load on a 0.002 m² steel rod creates σ = 10,000 / 0.002 = 5 MPa.',
  },
  {
    id: 'mech-torque',
    category: 'Mechanics',
    name: 'Moment / Torque',
    formula: 'τ = r · F · sin(θ)',
    symbols: 'τ = torque, r = lever arm length, F = applied force, θ = angle between r and F',
    units: 'τ (N·m), r (m), F (N)',
    example: 'Applying 40 N perpendicular to a 0.25 m wrench gives τ = 0.25 × 40 × 1 = 10 N·m.',
  },
  {
    id: 'mat-hooke',
    category: 'Materials Science',
    name: "Hooke's Law (Young's Modulus)",
    formula: 'E = σ / ε',
    symbols: "E = Young's modulus, σ = tensile stress, ε = axial strain (ΔL / L₀)",
    units: 'E (Pa or GPa), σ (Pa), ε (dimensionless)',
    example: 'If σ = 200 MPa produces ε = 0.001, E = 200×10⁶ / 0.001 = 200 GPa (steel).',
  },
  {
    id: 'mat-arrhenius',
    category: 'Materials Science',
    name: 'Diffusion Coefficient (Arrhenius)',
    formula: 'D = D₀ · exp(-Qd / (R · T))',
    symbols: 'D = diffusivity, D₀ = pre-exponential factor, Qd = activation energy, R = gas constant, T = absolute temperature',
    units: 'D (m²/s), Qd (J/mol), R = 8.314 J/(mol·K), T (K)',
    example: 'Higher temperature T reduces the negative exponent, increasing atomic diffusion rate exponentially.',
  },
];

export interface StarterQuizQuestion {
  id: string;
  subject: string;
  type: 'mcq' | 'tf' | 'short';
  question: string;
  options?: string[];
  correctAnswer: string;
  explanation: string;
}

export const STARTER_QUIZ_BANK: StarterQuizQuestion[] = [
  {
    id: 'q1',
    subject: 'Electrical Fundamentals',
    type: 'mcq',
    question: 'If voltage doubles across a constant resistor, what happens to the power dissipated?',
    options: ['Halves', 'Doubles', 'Quadruples', 'Remains constant'],
    correctAnswer: 'Quadruples',
    explanation: 'Since P = V² / R, doubling V increases V² by 4× when R is constant.',
  },
  {
    id: 'q2',
    subject: 'Physics',
    type: 'tf',
    question: 'True or False: In projectile motion (neglecting air resistance), the horizontal velocity component remains constant.',
    options: ['True', 'False'],
    correctAnswer: 'True',
    explanation: 'Gravity acts only vertically downward, so horizontal acceleration is zero and horizontal velocity stays constant.',
  },
  {
    id: 'q3',
    subject: 'Mechanics',
    type: 'mcq',
    question: 'Which SI unit corresponds to axial stress (σ = F / A)?',
    options: ['Joule (J)', 'Pascal (Pa)', 'Newton-meter (N·m)', 'Watt (W)'],
    correctAnswer: 'Pascal (Pa)',
    explanation: 'Force in Newtons divided by area in m² gives N/m², which is defined as 1 Pascal (Pa).',
  },
  {
    id: 'q4',
    subject: 'Mathematics',
    type: 'short',
    question: 'What is the derivative of f(x) = 3x² + 5x - 7 with respect to x?',
    correctAnswer: '6x + 5',
    explanation: 'Using the power rule: d/dx(3x²) = 6x, d/dx(5x) = 5, and the derivative of a constant (-7) is 0.',
  },
  {
    id: 'q5',
    subject: 'Materials Science',
    type: 'tf',
    question: 'True or False: Increasing temperature decreases the diffusion coefficient D of atoms in a solid.',
    options: ['True', 'False'],
    correctAnswer: 'False',
    explanation: 'By D = D₀ exp(-Qd / RT), increasing T increases thermal energy and increases D exponentially.',
  },
];
