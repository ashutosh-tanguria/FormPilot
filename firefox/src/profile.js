import * as db from "./db.js";
import { exactFact, validate } from "./engine.js";
import { feedbackDraft } from "./feedback.js";
export const sections = {
  "My Profile": {
    "Personal details":
      "Full name|First name|Middle name|Last name|Preferred name|Date of birth|Gender|Pronouns|Nationality|Languages|Biography|Interests",
    Contact:
      "Personal email|Work email|College email|Alternate email|Phone|Alternate phone|Country calling code|WhatsApp",
    Address:
      "Address line 1|Address line 2|City|District|State|Country|Postal code|Permanent address|Current address",
    Links:
      "LinkedIn|GitHub|Website|Coding profile|Portfolio|LeetCode|Codeforces|Kaggle|Hugging Face",
  },
  "Education & Career": {
    Education:
      "College|University|Degree|Branch|Roll number|Enrollment number|Graduation year|Joining year|Start date|End date|CGPA|Percentage|Coursework",
    Career:
      "Current company|Designation|Professional summary|Work experience|Previous experience|Skills|Preferred roles|Expected joining date|Availability|Notice period|Preferred locations|Expected compensation|Work authorization|Internship preferences",
  },
  "Projects & Achievements": {
    Project:
      "Project name|Technical challenge|Model failures|Description|Technologies|Responsibilities|Repository URL|Demo URL",
    Achievements:
      "Certifications|Awards|Hackathons|Publications|Research experience",
  },
};
const aliases = {
  "Full name":
    "name|customer name|applicant name|name of applicant|name of student|student name|candidate name|name of candidate|legal name|full legal name|नाम|पूरा नाम|नाम name",
  "First name": "given name|fname|given-name",
  "Last name": "surname|family name|lname",
  "Middle name": "additional name",
  "Personal email":
    "contact email|best contact email|email for communication|email|email address|e mail|email id|personal email address|ईमेल|ई मेल|ईमेल पता",
  "College email":
    "student email|institutional email|university email|college email id|school email|academic email",
  "Work email":
    "business email|company email|official email|work email address",
  Phone:
    "tel|telephone|telephone number|contact telephone|mobile|mobile no|mobile number|phone no|phone number|contact number|contact no|primary phone|cell phone|मोबाइल नंबर|फ़ोन नंबर",
  "Alternate phone":
    "alternative phone|secondary phone|alternate mobile number",
  "Country calling code":
    "dial code|country code|phone country code|tel country code",
  WhatsApp: "whatsapp number",
  "Date of birth": "birth date|dob|birthday|bday",
  Biography: "bio|about me|about yourself|tell us about yourself|short bio",
  College:
    "school|school name|school or college|institute|institution|institution name|educational institution|college name|institute name|college university|name of college|name of institute",
  University: "university name|name of university",
  Degree: "qualification|degree program",
  Branch: "major|field of study|specialization|department|discipline",
  "Roll number": "roll no|roll|student roll number",
  "Enrollment number": "enrolment number|enrollment no",
  "Graduation year":
    "year of graduation|passing year|year of passing|expected graduation year|graduation date year",
  "Joining year": "year of joining|admission year",
  "Current company":
    "current organization|current organisation|company|company name|employer|current employer|organization|organisation",
  Designation:
    "current role|job title|position|current designation|organization title",
  "Work experience": "experience|years of experience|total experience",
  Skills: "technical skills|key skills|skill set",
  "Address line 1": "address|street address|address1|address line1",
  "Address line 2": "address2|address line2",
  City: "town|address level2|शहर",
  State: "province|state province|address level1|राज्य",
  Country: "country name|देश",
  "Postal code": "zip|zipcode|zip code|pincode|pin code|postcode",
  Website: "personal website|website url|url",
  "Preferred locations":
    "preferred work locations|preferred work location|preferred location",
  "Expected compensation": "expected ctc",
  "Current address": "primary correspondence address",
  "Expected joining date": "joining date expected",
  "Coding profile": "programming profile",
  Portfolio: "work samples|portfolio link|portfolio url",
  LinkedIn: "linkedin profile|linkedin url|linkedin profile url|linkedin link",
  GitHub: "github profile|github url|github profile url|github link",
  "Project name": "project title",
  Description: "project description",
};
export const norm = (s) =>
  String(s ?? "")
    .normalize("NFKC")
    .toLowerCase()
    .replace(/^(?:please\s+)?(?:enter |provide |what is )?(?:your |the )?/, "")
    .replace(/\s*\((?:optional|required|dd.mm.yyyy|yyyy.mm.dd)\)\s*\*?$/, "")
    .replace(/[^\p{L}\p{M}\p{N}]/gu, "");
const keys = new Map();
for (const group of Object.values(sections))
  for (const fields of Object.values(group))
    for (const k of fields.split("|"))
      for (const a of [k, ...(aliases[k] || "").split("|")])
        if (a) keys.set(norm(a), k);
export const canonical = (k) => keys.get(norm(k)) || k;
export function migrateProfile(p = {}) {
  if (p.schema != null && ![1, 2].includes(p.schema))
    throw Error("Unsupported profile version");
  // Legacy records used array positions. Stable IDs let edits merge across backups.
  const records = (p.records || []).map((r, i) =>
    r.id
      ? r
      : {
          ...r,
          id:
            "legacy-record-" +
            i +
            "-" +
            (r.facts?.["Project name"] ||
              r.facts?.College ||
              r.facts?.["Current company"] ||
              r.type ||
              ""),
        },
  );
  const docs = (p.docs || []).map((d, i) =>
    d.id ? d : { ...d, id: "legacy-doc-" + i + "-" + d.name },
  );
  return {
    ...p,
    schema: 2,
    id: "v1-active",
    facts: Object.fromEntries(
      Object.entries(p.facts || {}).map(([k, v]) => [canonical(k), String(v)]),
    ),
    docs,
    context: p.context || "",
    style: p.style || "",
    prefs: p.prefs || {},
    extra: p.extra || [],
    records,
  };
}
export async function profile() {
  const rows = await db.all("profiles");
  return migrateProfile(rows.find((p) => p.id === "v1-active") || rows[0]);
}
export function resolve(p, f) {
  if (f.review || (f.occupied && !p.prefs.overwrite)) return;
  let label = f.label,
    key = canonical(label.replace(/\s*\*?\s*\(comma-separated\)\s*$/i, ""));
  if (
    !keys.has(norm(label)) &&
    f.auto &&
    (!label || label === "Unlabelled field" || label === f.name)
  )
    key = canonical(f.auto);
  const custom = p.extra.find((x) =>
    [x.name, ...x.aliases.split(",")].some(
      (a) => norm(a) && norm(a) === norm(label),
    ),
  );
  let facts = p.facts;
  const repeat = f.section?.match(
    /^(education|project|employment|career)\s*#?(\d+)/i,
  );
  if (repeat && +repeat[2] > 1)
    facts =
      p.records.filter(
        (x) =>
          norm(x.type) === norm(repeat[1].replace(/employment/i, "Career")),
      )[+repeat[2] - 2]?.facts || {};
  if (f.kind === "checkbox" && !custom) {
    const preference = /work location/i.test(f.section || "")
      ? "Preferred locations"
      : /technolog|skill/i.test(f.section || "")
        ? "Skills"
        : /interest/i.test(f.section || "")
          ? "Interests"
          : /internship|remote work/i.test((f.section || "") + " " + label)
            ? "Internship preferences"
            : null;
    if (
      preference &&
      facts[preference]?.split(/[,;\n]/).some((x) => norm(x) === norm(label))
    )
      return true;
  }
  let v =
    custom?.value ||
    (Object.hasOwn(facts, key)
      ? facts[key]
      : Object.hasOwn(facts, label)
        ? facts[label]
        : undefined);
  if (
    !v &&
    norm(label) === "collegeandgraduationyear" &&
    (facts.College || facts.University) &&
    facts["Graduation year"]
  )
    v = [facts.College || facts.University, facts["Graduation year"]].join(
      ", ",
    );
  const alternatives = label.split(/\s*(?:\/|\bor\b|[()])\s*/i).map(canonical);
  for (const candidate of alternatives) {
    const link = [
      "GitHub",
      "Portfolio",
      "LinkedIn",
      "Website",
      "Repository URL",
      "Demo URL",
    ].includes(candidate);
    if (v && !link && f.kind !== "url") break;
    const raw = v || (Object.hasOwn(facts, candidate) && facts[candidate]);
    if (!raw) continue;
    if (link || f.kind === "url") {
      v = undefined;
      try {
        const url = new URL(
          /^[\w.-]+\.[a-z]{2,}(?:\/|$)/i.test(raw) ? "https://" + raw : raw,
        );
        if (
          !["https:", "http:"].includes(url.protocol) ||
          url.password ||
          url.username ||
          (candidate === "GitHub" &&
            !/(^|\.)github\.com$/.test(url.hostname)) ||
          (candidate === "LinkedIn" &&
            !/(^|\.)linkedin\.com$/.test(url.hostname))
        )
          continue;
        v = url.href;
      } catch {
        continue;
      }
    } else v = raw;
    break;
  }
  if (!v && /work samples/i.test(label)) {
    for (const url of [facts["Demo URL"], facts["Repository URL"]]) {
      if (url && !validate({ kind: "url" }, url) && /^https?:\/\//i.test(url)) {
        v = url;
        break;
      }
    }
  }
  if (
    !v &&
    /^(proofofwork|projectevidence|linktowhatyoubuilt|linktoarelevantproject)$/.test(
      norm(label),
    )
  )
    v = facts["Demo URL"] || facts["Repository URL"];
  if (!v && key === "Full name" && facts["First name"] && facts["Last name"])
    v = [facts["First name"], facts["Middle name"], facts["Last name"]]
      .filter(Boolean)
      .join(" ");
  if (!v && key === "University" && /college/i.test(label)) v = facts.College;
  if (!v && key === "College" && /institution|college.*university/i.test(label))
    v = facts.University;
  if (
    !v &&
    ["First name", "Last name"].includes(key) &&
    facts["Full name"]?.trim().split(/\s+/).length === 2
  )
    v = facts["Full name"].trim().split(/\s+/)[key === "First name" ? 0 : 1];
  if (!v && key === "Current address" && facts["Address line 1"])
    v = [
      "Address line 1",
      "Address line 2",
      "City",
      "State",
      "Postal code",
      "Country",
    ]
      .map((k) => facts[k])
      .filter(Boolean)
      .join(", ");
  if (v) {
    if (key === "Country calling code" && f.options?.length) {
      const choices = f.options.filter(
        (o) => o.label.match(/\+\d{1,4}/)?.[0] === "+" + v.replace(/^\+/, ""),
      );
      if (choices.length === 1) v = choices[0].label;
    }
    if (
      f.kind === "number" &&
      /^\d+(?:\.\d+)?%$/.test(v) &&
      key === "Percentage"
    )
      v = v.slice(0, -1);
    if (f.kind === "url" && /^[a-z0-9.-]+\.[a-z]{2,}(?:\/|$)/i.test(v))
      v = "https://" + v;
    if (key === "Phone" && f.kind === "tel") v = v.replace(/[ ()-]/g, "");
    if (
      key === "Phone" &&
      f.maxLength === 10 &&
      /^\+?91\d{10}$/.test(v.replace(/[ ()-]/g, ""))
    )
      v = v.replace(/[ ()-]/g, "").slice(-10);
    if (
      key === "Date of birth" &&
      f.kind === "text" &&
      /dd.mm.yyyy/i.test(label + " " + f.placeholder)
    )
      v = v
        .split("-")
        .reverse()
        .join(/dd-mm/i.test(label + " " + f.placeholder) ? "-" : "/");
    return exactFact({ facts: { [label]: v } }, f)?.value;
  }
  if (!f.erpFeedback) return;
  const { sentiment, numeric, course, faculty, comment } = p.prefs;
  if (["textarea", "richtext"].includes(f.kind)) {
    const s =
      (/faculty|teacher|professor|instructor/i.test(label)
        ? faculty
        : /course|subject/i.test(label)
          ? course
          : "") || comment;
    if (s && !validate(f, s)) return s;
  }
  const negative =
    /\b(not|never|poor|unfair|unclear|confusing|too fast|too slow|disorganized|ineffective)\b/i.test(
      label,
    );
  if (negative && !p.prefs.reverse) return;
  return feedbackDraft(
    { ...f, label: negative ? "Rating" : label },
    {
      sentiment: negative
        ? { positive: "critical", critical: "positive", neutral: "neutral" }[
            sentiment
          ]
        : sentiment,
      numeric,
    },
  )?.value;
}
