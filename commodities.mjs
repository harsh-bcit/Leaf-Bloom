// Shared commodity naming. One key per vegetable, whichever spelling a source uses.
export function normalizeCommodity(value) {
  const name = String(value || '').trim().toLowerCase().replace(/\s+/g, ' ').replace(/\s*\(\s*/g, '(').replace(/\s*\)/g, ')');
  const aliases = new Map([
    ['bhindi(ladies finger)', 'okra'], ['cucumbar(kheera)', 'cucumber'], ['raddish', 'radish'], ['radish(daikon)', 'radish'],
    ['green chilli', 'green chili'], ['green chilly', 'green chili'],
    // Agmarknet renamed this item; the file switches from "Pea Pod" to "Peas Wet" on 30 Nov.
    ['pea pod/pea cod/हरी मटर', 'green peas'], ['peas wet', 'green peas'], ['peas(wet)', 'green peas'],
    ['methi(leaves)', 'fenugreek leaves'], ['ginger(green)', 'ginger'],
    ['bell pepper (capsicum)', 'capsicum'], ['eggplant (brinjal or aubergine)', 'brinjal'],
  ]);
  return aliases.get(name) || name;
}

export const normalizeMarket = value => String(value || '').trim().toLowerCase().replace(/\s+/g, ' ');

// Display names where the raw Agmarknet spelling is awkward.
export const DISPLAY_NAMES = { okra: 'Bhindi (Ladies Finger)', cucumber: 'Cucumber (Kheera)', radish: 'Radish', 'green peas': 'Green Peas', 'fenugreek leaves': 'Methi (Leaves)', ginger: 'Ginger (Green)', 'green chili': 'Green Chilli' };
