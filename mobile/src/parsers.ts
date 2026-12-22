import { AnalysisRecord } from "./types";

function decodeEntities(input: string): string {
  return input
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => String.fromCharCode(parseInt(dec, 10)));
}

function stripTags(html: string): string {
  return decodeEntities(html.replace(/<[^>]*>/g, " "))
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Parse the unmodified /history HTML table rows returned by
 * https://github.com/meha182006/skindetective
 */
export function parseHistoryHtml(
  html: string,
  uncertainById: Map<number, boolean> = new Map()
): AnalysisRecord[] {
  const results: AnalysisRecord[] = [];
  const rowRegex = /<tr[^>]*class="[^"]*history-row[^"]*"[^>]*>([\s\S]*?)<\/tr>/gi;
  let match: RegExpExecArray | null;

  while ((match = rowRegex.exec(html)) !== null) {
    const rowHtml = match[1];
    const idMatch =
      rowHtml.match(/\/result\/(\d+)/) ||
      rowHtml.match(/\/analysis\/image\/(\d+)/) ||
      rowHtml.match(/\/history\/delete\/(\d+)/);
    if (!idMatch) continue;
    const id = parseInt(idMatch[1], 10);

    const tdMatches = [...rowHtml.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/gi)].map((m) => m[1]);
    if (tdMatches.length < 4) continue;

    const diseaseCell = tdMatches[1];
    const classMatch = diseaseCell.match(/<strong>([\s\S]*?)<\/strong>/i);
    const sevMatch = diseaseCell.match(/class="[^"]*text-muted[^"]*"[^>]*>([\s\S]*?)<\/div>/i);
    const predictedClass = classMatch ? stripTags(classMatch[1]) : stripTags(diseaseCell);
    const severityLabel = sevMatch ? stripTags(sevMatch[1]) || null : null;

    const confText = stripTags(tdMatches[2]);
    const confMatch = confText.match(/(\d+(?:\.\d+)?)\s*%/);
    const confidence = confMatch ? Math.min(1, Math.max(0, parseFloat(confMatch[1]) / 100)) : 0;

    const createdAt = stripTags(tdMatches[3]) || null;

    results.push({
      id,
      predicted_class: predictedClass || "Unknown",
      confidence: Number(confidence.toFixed(4)),
      is_uncertain: Boolean(uncertainById.get(id)),
      severity_label: severityLabel,
      top3: [],
      quality: {},
      created_at: createdAt,
      has_image: true,
      has_gradcam: true,
      image_url: `/analysis/image/${id}`,
      gradcam_url: `/analysis/gradcam/${id}`,
      pdf_url: `/report/${id}/pdf`,
    });
  }

  return results;
}

/**
 * Parse the unmodified /result/<id> HTML page for rich details
 * when viewing an older scan from History/Dashboard.
 */
export function parseResultHtml(id: number, html: string): AnalysisRecord {
  const confMatch = html.match(/class="[^"]*rsc-ring-inner[^"]*"[\s\S]*?<strong>([\d.]+)%\s*<\/strong>/i);
  const confidence = confMatch ? Math.min(1, Math.max(0, parseFloat(confMatch[1]) / 100)) : 0;

  const nameMatch = html.match(/<h2[^>]*class="[^"]*rsc-name[^"]*"[^>]*>([\s\S]*?)<\/h2>/i);
  const predictedClass = nameMatch ? stripTags(nameMatch[1]) : "Skin Analysis";

  const sevMatch = html.match(/class="[^"]*severity-badge[^"]*"[^>]*>([\s\S]*?)<\/span>/i);
  const severityLabel = sevMatch ? stripTags(sevMatch[1]) : null;

  const descMatch = html.match(/<p[^>]*class="[^"]*rsc-desc[^"]*"[^>]*>([\s\S]*?)<\/p>/i);
  const summary = descMatch ? stripTags(descMatch[1]) : null;

  const isUncertain = /Low confidence\.|Result is inconclusive/i.test(html);

  const extractList = (headingPattern: RegExp): string[] => {
    const sections = [...html.matchAll(/<div[^>]*class="[^"]*rsc-section[^"]*"[^>]*>([\s\S]*?)<\/div>/gi)];
    for (const sec of sections) {
      const content = sec[1];
      if (headingPattern.test(content)) {
        const items = [...content.matchAll(/<li[^>]*>([\s\S]*?)<\/li>/gi)].map((m) => stripTags(m[1]));
        if (items.length) return items;
        const pills = [...content.matchAll(/class="[^"]*area-pill[^"]*"[^>]*>([\s\S]*?)<\/span>/gi)].map((m) =>
          stripTags(m[1])
        );
        if (pills.length) return pills;
      }
    }
    return [];
  };

  return {
    id,
    predicted_class: predictedClass,
    confidence: Number(confidence.toFixed(4)),
    is_uncertain: isUncertain,
    severity_label: severityLabel,
    summary,
    signs: extractList(/Common Symptoms/i),
    causes: extractList(/Possible Causes/i),
    affected_areas: extractList(/Commonly Affected Areas/i),
    prevention: extractList(/Prevention Tips/i),
    top3: [],
    quality: {},
    created_at: null,
    has_image: true,
    has_gradcam: true,
    image_url: `/analysis/image/${id}`,
    gradcam_url: `/analysis/gradcam/${id}`,
    pdf_url: `/report/${id}/pdf`,
  };
}

/**
 * Parse basic profile fields from the unmodified /profile HTML page.
 */
export function parseProfileHtml(html: string): {
  full_name?: string;
  email?: string;
  analyses_total?: number;
  member_since?: string | null;
  is_admin?: boolean;
} {
  const nameMatch = html.match(/name="full_name"[^>]*value="([^"]*)"/i);
  const emailMatch = html.match(/class="[^"]*profile-card[^"]*"[\s\S]*?<div[^>]*class="[^"]*text-muted[^"]*"[^>]*>([\s\S]*?)<\/div>/i);
  const totalMatch = html.match(/<dt>\s*Total analyses\s*<\/dt>\s*<dd>([\d]+)<\/dd>/i);
  const sinceMatch = html.match(/<dt>\s*Member since\s*<\/dt>\s*<dd>([\s\S]*?)<\/dd>/i);
  const isAdmin = /Administrator/i.test(html);

  const memberSinceRaw = sinceMatch ? stripTags(sinceMatch[1]) : null;
  return {
    full_name: nameMatch ? decodeEntities(nameMatch[1]).trim() : undefined,
    email: emailMatch ? stripTags(emailMatch[1]).toLowerCase() : undefined,
    analyses_total: totalMatch ? parseInt(totalMatch[1], 10) : undefined,
    member_since: memberSinceRaw && memberSinceRaw !== "—" ? memberSinceRaw : null,
    is_admin: isAdmin,
  };
}
