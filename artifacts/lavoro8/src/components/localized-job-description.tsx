import { useMemo } from "react";
import { useLang } from "@/lib/lang-context";
import { getEnrichedDescription } from "@/lib/enrich-description";
import {
  extractPlainJobDescription,
  useAutoTranslate,
  useTranslatedCategory,
  useTranslatedContract,
  type JobTranslationsMap,
} from "@/lib/auto-translate";

interface LocalizedJobDescriptionProps {
  title: string;
  company?: string | null;
  city?: string | null;
  category?: string | null;
  description?: string | null;
  salaryMin?: number | null;
  salaryMax?: number | null;
  contractType?: string | null;
  translations?: JobTranslationsMap;
  className?: string;
}

function esc(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

const TEMPLATED_LANGS = new Set(["it", "ka", "uk", "en", "es", "de"]);

/**
 * Renders a job description fully localized into the active site language:
 * - Translates title, contract type, category, and raw description (in ANY source language)
 * - Uses pre-translated strings from the 20-minute job bot feed when available
 * - Automatically translates the structured headings/sections for all remaining 17 languages too
 */
export function LocalizedJobDescription({
  title,
  company,
  city,
  category,
  description,
  salaryMin,
  salaryMax,
  contractType,
  translations,
  className = "text-muted-foreground leading-relaxed text-[15px] prose prose-sm max-w-none",
}: LocalizedJobDescriptionProps) {
  const { lang } = useLang();
  const pre = translations?.[lang];

  const plainRaw = useMemo(() => extractPlainJobDescription(description), [description]);

  // Translate job title, raw description, contract, and category into the active language
  const translatedTitle = useAutoTranslate(title, pre?.title);
  const translatedRaw = useAutoTranslate(plainRaw, pre?.description);
  const translatedContract = useTranslatedContract(pre?.contractType ?? contractType);
  const translatedCategory = useTranslatedCategory(category);

  // Use native structured template when available, otherwise generate clean English template
  const templateLang = TEMPLATED_LANGS.has(lang) ? lang : "en";

  const html = useMemo(
    () =>
      getEnrichedDescription(
        translatedTitle || title,
        company,
        city,
        translatedCategory || category,
        translatedRaw || plainRaw,
        salaryMin,
        salaryMax,
        translatedContract || contractType,
        templateLang
      ),
    [
      translatedTitle,
      title,
      company,
      city,
      translatedCategory,
      category,
      translatedRaw,
      plainRaw,
      salaryMin,
      salaryMax,
      translatedContract,
      contractType,
      templateLang,
    ]
  );

  // For the 17 languages without a dedicated hardcoded template in enrich-description.ts,
  // also translate the section headings & body summary seamlessly!
  const needsExtraSectionTranslate = !TEMPLATED_LANGS.has(lang);
  const headingOverview = useAutoTranslate(needsExtraSectionTranslate ? "Company Overview & Role" : "");
  const headingResp = useAutoTranslate(needsExtraSectionTranslate ? "Key Responsibilities" : "");
  const headingReq = useAutoTranslate(needsExtraSectionTranslate ? "Requirements & Qualifications" : "");
  const headingCond = useAutoTranslate(needsExtraSectionTranslate ? "Benefits & Working Conditions" : "");
  const headingApply = useAutoTranslate(needsExtraSectionTranslate ? "How to Apply" : "");
  const labelContract = useAutoTranslate(needsExtraSectionTranslate ? "Contract Type:" : "");
  const labelSalary = useAutoTranslate(needsExtraSectionTranslate ? "Salary:" : "");
  const labelLocation = useAutoTranslate(needsExtraSectionTranslate ? "Location:" : "");
  const labelApplyText = useAutoTranslate(
    needsExtraSectionTranslate
      ? 'Submit your application directly on lavoro8.com by clicking "Apply Now".'
      : ""
  );

  const finalHtml = useMemo(() => {
    if (!needsExtraSectionTranslate) return html;
    return html
      .replace("Company Overview & Role", esc(headingOverview))
      .replace("Key Responsibilities", esc(headingResp))
      .replace("Requirements & Qualifications", esc(headingReq))
      .replace("Benefits & Working Conditions", esc(headingCond))
      .replace("How to Apply", esc(headingApply))
      .replace("Contract Type:", esc(labelContract))
      .replace("Salary:", esc(labelSalary))
      .replace("Location:", esc(labelLocation))
      .replace(/Submit your application on <strong>lavoro8\.com<\/strong>[\s\S]*?<\/p>/, `${esc(labelApplyText)}</p>`);
  }, [
    html,
    needsExtraSectionTranslate,
    headingOverview,
    headingResp,
    headingReq,
    headingCond,
    headingApply,
    labelContract,
    labelSalary,
    labelLocation,
    labelApplyText,
  ]);

  return <div className={className} dangerouslySetInnerHTML={{ __html: finalHtml }} />;
}
