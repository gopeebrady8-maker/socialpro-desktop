/** Database row types shared by desktop, and later web and mobile apps. */
import type { Platform } from './platforms';
export type { Platform };
export type PostStatus = 'idea' | 'draft' | 'ready' | 'posted';
export type BrandRole = 'owner' | 'editor' | 'viewer';
export type PlanTier = 'starter' | 'pro' | 'agency';
export type Voice = 'friendly' | 'professional' | 'playful' | 'bold';
export type Goal = 'sales' | 'awareness' | 'engagement' | 'launch';

export interface Brand {
  id: string; owner_id: string; name: string; logo_path: string | null; industry: string | null; location: string | null; country: string | null;
  target_audience: string | null; voice: Voice; colours: string[]; products: string | null; words_to_avoid: string[];
  is_demo: boolean; created_at: string; website?: string | null;
}
export interface Post {
  id: string; brand_id: string; campaign_id: string | null; idea_id: string | null; platform: Platform;
  scheduled_at: string | null; title: string; caption: string; hashtags: string[]; media_paths: string[];
  post_type: string | null; campaign_stage: 'teaser' | 'launch' | 'reminder' | 'last_chance' | null; status: PostStatus;
  approved_by: string | null; approved_at: string | null; created_at: string; updated_at: string;
}
export interface Idea {
  id: string; brand_id: string; title: string; body: string | null; platform: Platform | null; goal: Goal | null;
  format: string | null; moment: string | null; suggested_date: string | null; source_video_id: string | null;
  is_saved: boolean; is_dismissed: boolean; created_at: string;
}
export interface Campaign {
  id: string; brand_id: string; name: string; goal: string | null; offer: string | null; starts_on: string; ends_on: string;
  platforms: Platform[]; budget_zar_cents: number | null; result_note: string | null; created_at: string;
}
export interface HashtagGroup { id: string; brand_id: string; name: string; hashtags: string[]; created_at: string; }
export interface PostResult { post_id: string; reach: number | null; likes: number | null; comments: number | null; shares: number | null; saves: number | null; clicks: number | null; sales: number | null; source: string; }
export interface PostComment { id: string; post_id: string; author_id: string; body: string; created_at: string; }
export interface SocialAccount {
  id: string; brand_id: string; platform: Platform; external_id: string; handle: string | null; account_type: string | null;
  status: 'connected' | 'expired' | 'revoked' | 'error'; last_synced_at: string | null; last_error: string | null;
  display_name?: string | null; avatar_url?: string | null; profile_url?: string | null; bio?: string | null;
  followers?: number | null; following?: number | null; posts_count?: number | null; total_views?: number | null; total_likes?: number | null;
}
export interface Video {
  id: string; brand_id: string; platform: Platform; external_id: string; title: string | null; permalink: string | null;
  thumbnail_url: string | null; duration_sec: number | null; published_at: string | null;
  views: number | null; reach: number | null; likes: number | null; comments: number | null; shares: number | null; saves: number | null;
  follows: number | null; profile_visits: number | null; link_clicks: number | null;
  avg_watch_sec: number | null; avg_watch_pct: number | null; total_watch_sec: number | null; non_follower_pct: number | null;
  retention: { t: number; pct: number }[] | null; traffic_sources: { label: string; pct: number }[] | null;
  ai_analysis: VideoAnalysis | null; synced_at: string; media_type?: string | null; account_id?: string | null;
}
export interface VideoAnalysis {
  verdict: 'worked' | 'held_back';
  reasons: { title: string; body: string }[];
  ideas: { kind: string; title: string; hook: string; platform: string; length_sec: number; best_time: string; why: string }[];
}
export interface Member { brand_id: string; user_id: string; role: BrandRole; profile?: { full_name: string | null } }
export interface PlanRow { tier: PlanTier; name: string; price_zar_cents: number; max_brands: number; ai_captions_per_month: number | null; campaigns: boolean; analytics: boolean; client_reports: boolean; team_members: boolean; }

export type TableName = 'brands' | 'posts' | 'ideas' | 'campaigns' | 'hashtag_groups' | 'videos' | 'social_accounts' | 'post_results' | 'post_comments';
