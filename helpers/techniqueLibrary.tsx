// Built-in moves library. Martial-art agnostic: generic striking and grappling
// techniques, no syllabus, no belts. Hebrew names are EXTRAPOLATED (Amit to check).
export type Discipline = "striking" | "grappling";
export type Category = "stance" | "punch" | "kick" | "elbow-knee" | "defence" | "takedown" | "escape";
export type GlyphName =
  | "stance" | "jab" | "cross" | "hook" | "uppercut" | "frontKick" | "roundKick" | "knee" | "elbow"
  | "slip" | "sprawl" | "shot" | "shrimp" | "bridge" | "standUp";

export type Technique = {
  key: string;
  discipline: Discipline;
  category: Category;
  level: "basic" | "mid";
  glyph: GlyphName;
  name: { en: string; he: string };
  cues: { en: string[]; he: string[] };
};

export const TECHNIQUES: Technique[] = [
  { key: "fighting-stance", discipline: "striking", category: "stance", level: "basic", glyph: "stance",
    name: { en: "Fighting stance", he: "עמידת קרב" },
    cues: { en: ["Feet shoulder-width, rear heel light", "Chin down, hands at cheekbones"], he: ["רגליים ברוחב כתפיים, עקב אחורי קל", "סנטר למטה, ידיים בגובה עצמות הלחיים"] } },
  { key: "jab", discipline: "striking", category: "punch", level: "basic", glyph: "jab",
    name: { en: "Jab", he: "ג'אב" },
    cues: { en: ["Turn the lead fist over at full reach", "Rear hand stays home on the chin"], he: ["סובב את האגרוף הקדמי בהושטה מלאה", "היד האחורית נשארת על הסנטר"] } },
  { key: "cross", discipline: "striking", category: "punch", level: "basic", glyph: "cross",
    name: { en: "Cross", he: "קרוס" },
    cues: { en: ["Pivot the rear foot and hip together", "Return on the same line"], he: ["סובב רגל אחורית ואגן יחד", "חזור באותו קו"] } },
  { key: "lead-hook", discipline: "striking", category: "punch", level: "mid", glyph: "hook",
    name: { en: "Lead hook", he: "הוק קדמי" },
    cues: { en: ["Elbow level with the fist", "Turn from the lead foot, not the arm"], he: ["מרפק בגובה האגרוף", "סיבוב מהרגל הקדמית, לא מהיד"] } },
  { key: "rear-uppercut", discipline: "striking", category: "punch", level: "mid", glyph: "uppercut",
    name: { en: "Rear uppercut", he: "אפרקאט אחורי" },
    cues: { en: ["Dip the knees, drive up through the hip", "Keep the fist close to the body"], he: ["כופף ברכיים ודחוף למעלה מהאגן", "האגרוף צמוד לגוף"] } },
  { key: "front-kick", discipline: "striking", category: "kick", level: "basic", glyph: "frontKick",
    name: { en: "Front kick", he: "בעיטה קדמית" },
    cues: { en: ["Chamber the knee high first", "Push the hip through, recoil to stance"], he: ["הרם ברך גבוה קודם", "דחוף אגן קדימה וחזור לעמידה"] } },
  { key: "roundhouse-kick", discipline: "striking", category: "kick", level: "mid", glyph: "roundKick",
    name: { en: "Roundhouse kick", he: "בעיטה מעגלית" },
    cues: { en: ["Pivot the support foot away", "Hands stay up through the turn"], he: ["סובב את רגל התמך החוצה", "ידיים למעלה לאורך כל הסיבוב"] } },
  { key: "rear-knee", discipline: "striking", category: "elbow-knee", level: "basic", glyph: "knee",
    name: { en: "Rear knee", he: "ברך אחורית" },
    cues: { en: ["Hips forward, rise on the support toes", "Pull the hands down as the knee rises"], he: ["אגן קדימה, עלייה על בהונות רגל התמך", "משוך ידיים למטה כשהברך עולה"] } },
  { key: "horizontal-elbow", discipline: "striking", category: "elbow-knee", level: "mid", glyph: "elbow",
    name: { en: "Horizontal elbow", he: "מרפק אופקי" },
    cues: { en: ["Short arc, shoulder turns with it", "Other hand covers the face"], he: ["קשת קצרה, הכתף מסתובבת יחד", "היד השנייה מכסה את הפנים"] } },
  { key: "slip", discipline: "striking", category: "defence", level: "basic", glyph: "slip",
    name: { en: "Slip", he: "התחמקות (סליפ)" },
    cues: { en: ["Bend at the knees and hip, not the neck", "Eyes stay on the target"], he: ["כופף ברכיים ואגן, לא את הצוואר", "עיניים על המטרה"] } },
  { key: "sprawl", discipline: "grappling", category: "defence", level: "basic", glyph: "sprawl",
    name: { en: "Sprawl", he: "ספרול" },
    cues: { en: ["Throw the legs back, hips heavy to the mat", "Chest over the opponent's shoulders"], he: ["זרוק רגליים לאחור, אגן כבד לרצפה", "חזה מעל כתפי היריב"] } },
  { key: "double-leg", discipline: "grappling", category: "takedown", level: "mid", glyph: "shot",
    name: { en: "Double-leg shot", he: "הפלת שתי רגליים" },
    cues: { en: ["Level change before the step", "Head up, back straight on the penetration step"], he: ["הורדת גובה לפני הצעד", "ראש למעלה וגב ישר בצעד החדירה"] } },
  { key: "hip-escape", discipline: "grappling", category: "escape", level: "basic", glyph: "shrimp",
    name: { en: "Hip escape (shrimp)", he: "בריחת אגן (שרימפ)" },
    cues: { en: ["Push off the foot, drive the hips away", "Frame with the forearms"], he: ["דחוף מכף הרגל והזז את האגן הרחק", "מסגרת עם האמות"] } },
  { key: "bridge", discipline: "grappling", category: "escape", level: "basic", glyph: "bridge",
    name: { en: "Bridge (upa)", he: "גשר (אופה)" },
    cues: { en: ["Heels close to the hips", "Drive up over the shoulder, not straight up"], he: ["עקבים קרוב לאגן", "דחיפה מעל הכתף, לא ישר למעלה"] } },
  { key: "technical-stand-up", discipline: "grappling", category: "escape", level: "basic", glyph: "standUp",
    name: { en: "Technical stand-up", he: "קימה טכנית" },
    cues: { en: ["Post hand behind, lead hand guards the face", "Swing the leg back under, not forward"], he: ["יד תומכת מאחור, יד קדמית שומרת על הפנים", "הרגל עוברת לאחור מתחת, לא קדימה"] } },
];

export const techniqueByKey = (key: string) => TECHNIQUES.find((row) => row.key === key);