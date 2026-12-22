export interface UserProfile {
  id: number;
  email: string;
  full_name: string;
  is_admin: boolean;
  created_at?: string | null;
  created_at_iso?: string | null;
  analyses_total?: number;
}

export interface TopPrediction {
  class: string;
  prob: number;
}

export interface QualityMetrics {
  width?: number;
  height?: number;
  sharpness?: number;
  brightness?: number;
  contrast?: number;
  problems?: string[];
  warnings?: string[];
  ok?: boolean;
}

export interface AnalysisRecord {
  id: number;
  user_id?: number;
  predicted_class: string;
  confidence: number;
  is_uncertain: boolean;
  severity?: string | null;
  severity_label?: string | null;
  severity_color?: string | null;
  summary?: string | null;
  causes?: string[];
  affected_areas?: string[];
  prevention?: string[];
  signs?: string[];
  top3: TopPrediction[];
  quality: QualityMetrics;
  symptoms?: Record<string, unknown>;
  created_at: string | null;
  created_at_iso?: string | null;
  has_image: boolean;
  has_gradcam: boolean;
  image_url?: string | null;
  gradcam_url?: string | null;
  pdf_url?: string | null;
  source?: string;
}

export interface WeeklyPoint {
  label: string;
  value: number;
}

export interface DistributionPoint {
  label: string;
  value: number;
}

export interface UserStats {
  total_analyses: number;
  uncertain_analyses: number;
  average_confidence: number;
  last_analysis: {
    id: number;
    predicted_class: string;
    confidence: number;
    created_at: string | null;
  } | null;
  weekly: WeeklyPoint[];
  distribution: DistributionPoint[];
  recent: Array<{
    id: number;
    predicted_class: string;
    confidence: number;
    is_uncertain: boolean;
    created_at: string | null;
  }>;
}

export interface HealthResponse {
  ok: boolean;
  app: string;
  version: string;
  model_loaded: boolean;
  classes_count: number;
  realtime: boolean;
  timestamp: string;
  disclaimer?: string;
}

export interface CompareResponse {
  ok: boolean;
  left: AnalysisRecord;
  right: AnalysisRecord;
  confidence_delta: number;
  same_class: boolean;
  disclaimer?: string;
}

export const EDUCATIONAL_DISCLAIMER =
  "For educational and demonstration purposes only. Derma AI does not provide a medical diagnosis — always consult a qualified dermatologist for any skin concern.";

export const SYMPTOM_OPTIONS = [
  "Itching",
  "Bleeding or crusting",
  "Size change",
  "Color change",
  "Pain or tenderness",
  "Asymmetrical shape",
];
