import type { Lang, SystemKey } from "./types";

/**
 * Body systems -> HPO top-level "Phenotypic abnormality" branches.
 * The ETL walks the HPO hierarchy (hp.obo) and tags each disease with the systems
 * of its very frequent / frequent phenotypes.
 */
export const SYSTEM_HPO: Record<SystemKey, string> = {
  mus: "HP:0003011", // Abnormality of the musculature
  ner: "HP:0000707", // Abnormality of the nervous system
  blo: "HP:0001871", // Abnormality of blood and blood-forming tissues
  met: "HP:0001939", // Abnormality of metabolism/homeostasis
  lun: "HP:0002086", // Abnormality of the respiratory system
  bon: "HP:0000924", // Abnormality of the skeletal system
  hea: "HP:0001626", // Abnormality of the cardiovascular system
  dig: "HP:0025031", // Abnormality of the digestive system
  kid: "HP:0000119", // Abnormality of the genitourinary system
  dev: "HP:0012759", // Neurodevelopmental abnormality
  imm: "HP:0002715", // Abnormality of the immune system
  ski: "HP:0001574", // Abnormality of the integument
};

export const SYSTEMS: Record<SystemKey, Record<Lang, string>> = {
  mus: { pt: "Músculos e movimento", es: "Músculos y movimiento", en: "Muscles and movement" },
  ner: { pt: "Cérebro e nervos", es: "Cerebro y nervios", en: "Brain and nerves" },
  blo: { pt: "Sangue", es: "Sangre", en: "Blood" },
  met: { pt: "Metabolismo", es: "Metabolismo", en: "Metabolism" },
  lun: { pt: "Pulmões", es: "Pulmones", en: "Lungs" },
  bon: { pt: "Ossos e crescimento", es: "Huesos y crecimiento", en: "Bones and growth" },
  hea: { pt: "Coração e vasos", es: "Corazón y vasos", en: "Heart and vessels" },
  dig: { pt: "Fígado e digestão", es: "Hígado y digestión", en: "Liver and digestion" },
  kid: { pt: "Rins e aparelho urinário", es: "Riñones y aparato urinario", en: "Kidneys and urinary tract" },
  dev: { pt: "Desenvolvimento e aprendizagem", es: "Desarrollo y aprendizaje", en: "Development and learning" },
  imm: { pt: "Sistema imunitário", es: "Sistema inmunitario", en: "Immune system" },
  ski: { pt: "Pele", es: "Piel", en: "Skin" },
};

/**
 * Everyday symptom chips. Each maps to HPO ids (exact annotations) and English keywords
 * matched against HPO term names, so related terms are found too.
 */
export const SYMPTOMS: Record<string, { hpo: string[]; kw: RegExp; label: Record<Lang, string>; care?: string }> = {
  weak: { hpo: ["HP:0001324", "HP:0003690"], kw: /muscle weakness|muscular weakness/i, label: { pt: "Fraqueza muscular", es: "Debilidad muscular", en: "Muscle weakness" }, care: "weak" },
  walk: { hpo: ["HP:0002359", "HP:0001288"], kw: /frequent falls|gait disturbance|difficulty walking/i, label: { pt: "Quedas ou dificuldade a andar", es: "Caídas o dificultad para caminar", en: "Falls or trouble walking" }, care: "weak" },
  breath: { hpo: ["HP:0002094", "HP:0002093", "HP:0002205"], kw: /dyspnea|respiratory insufficiency|respiratory infections/i, label: { pt: "Falta de ar ou infeções respiratórias", es: "Falta de aire o infecciones respiratorias", en: "Breathlessness or chest infections" }, care: "breath" },
  swal: { hpo: ["HP:0002015"], kw: /dysphagia|swallowing/i, label: { pt: "Dificuldade em engolir", es: "Dificultad para tragar", en: "Trouble swallowing" }, care: "swal" },
  seiz: { hpo: ["HP:0001250"], kw: /seizure|epilep/i, label: { pt: "Convulsões", es: "Convulsiones", en: "Seizures" }, care: "seiz" },
  devd: { hpo: ["HP:0001263", "HP:0001249"], kw: /developmental delay|intellectual disability/i, label: { pt: "Atraso no desenvolvimento", es: "Retraso en el desarrollo", en: "Developmental delay" }, care: "devd" },
  bleed: { hpo: ["HP:0001892", "HP:0000978"], kw: /bleeding|bruising|hemorrhage/i, label: { pt: "Hemorragias ou nódoas negras fáceis", es: "Sangrados o moratones fáciles", en: "Bleeding or easy bruising" }, care: "bleed" },
  tired: { hpo: ["HP:0012378", "HP:0001903"], kw: /fatigue|anemia/i, label: { pt: "Cansaço ou anemia", es: "Cansancio o anemia", en: "Tiredness or anaemia" }, care: "tired" },
  frac: { hpo: ["HP:0002757", "HP:0002659"], kw: /fractures?/i, label: { pt: "Fraturas fáceis", es: "Fracturas fáciles", en: "Easy fractures" }, care: "frac" },
  short: { hpo: ["HP:0004322"], kw: /short stature/i, label: { pt: "Baixa estatura", es: "Talla baja", en: "Short stature" } },
  tall: { hpo: ["HP:0000098"], kw: /tall stature/i, label: { pt: "Estatura alta, braços longos", es: "Estatura alta, brazos largos", en: "Tall, long limbs" } },
  pain: { hpo: ["HP:0012531"], kw: /\bpain\b|acroparesthesia/i, label: { pt: "Dor crónica", es: "Dolor crónico", en: "Chronic pain" }, care: "pain" },
  mem: { hpo: ["HP:0002354", "HP:0100543", "HP:0000726"], kw: /memory impairment|cognitive impairment|dementia/i, label: { pt: "Perda de memória ou confusão", es: "Pérdida de memoria o confusión", en: "Memory loss or confusion" }, care: "mem" },
  invol: { hpo: ["HP:0002072", "HP:0001336"], kw: /chorea|myoclonus|involuntary movements|dystonia/i, label: { pt: "Movimentos involuntários", es: "Movimientos involuntarios", en: "Involuntary movements" }, care: "invol" },
  bal: { hpo: ["HP:0001251"], kw: /ataxia/i, label: { pt: "Falta de equilíbrio", es: "Falta de equilibrio", en: "Poor balance" }, care: "bal" },
  eat: { hpo: ["HP:0002591"], kw: /polyphagia|hyperphagia/i, label: { pt: "Fome excessiva", es: "Hambre excesiva", en: "Excessive hunger" }, care: "eat" },
  heart: { hpo: ["HP:0001638", "HP:0001627"], kw: /cardiomyopathy|arrhythmia|heart/i, label: { pt: "Problemas de coração", es: "Problemas de corazón", en: "Heart problems" }, care: "heart" },
  kidn: { hpo: ["HP:0000077", "HP:0000083"], kw: /renal|kidney|proteinuria/i, label: { pt: "Problemas de rins", es: "Problemas de riñón", en: "Kidney problems" } },
  livr: { hpo: ["HP:0002240", "HP:0001744"], kw: /hepatomegaly|splenomegaly|liver/i, label: { pt: "Problemas de fígado ou baço", es: "Problemas de hígado o bazo", en: "Liver or spleen problems" } },
  skin: { hpo: ["HP:0000957"], kw: /caf[eé]-au-lait|skin lesion|angiokeratoma/i, label: { pt: "Manchas na pele", es: "Manchas en la piel", en: "Skin spots" } },
  ulc: { hpo: ["HP:0000155"], kw: /oral ulcer|aphthous|genital ulcer/i, label: { pt: "Aftas e úlceras", es: "Aftas y úlceras", en: "Mouth sores and ulcers" } },
};

export function symptomMatches(key: string, hpoId: string, term: string): boolean {
  const s = SYMPTOMS[key];
  return !!s && (s.hpo.includes(hpoId) || s.kw.test(term));
}
