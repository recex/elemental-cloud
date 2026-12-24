export type TableName =
  | 'projects' | 'servers' | 'applications' | 'apis' | 'endpoints' | 'request_logs'
  | 'automations' | 'executions' | 'ai_providers' | 'ai_models' | 'conversations' | 'activities';

export interface Base { id: string; created_at: string }
export type NewRow<T extends Base> = Omit<T, 'id' | 'created_at'>;
export type CheckStatus = 'unknown' | 'online' | 'offline';

export interface Project extends Base {
  name: string; url: string; engine: string; region: string; notes: string;
  check_status: CheckStatus; last_check_at: string | null;
}
export interface Server extends Base {
  name: string; host: string; provider: string; region: string;
  kind: 'vps' | 'dedicado' | 'container' | 'serverless' | 'outro'; notes: string;
  check_status: CheckStatus; last_check_at: string | null; latency_ms: number | null;
}
export interface App extends Base {
  name: string; url: string; repo: string; server_id: string | null;
  environment: 'producao' | 'homologacao' | 'desenvolvimento'; stack: string;
  state: 'ativo' | 'pausado' | 'arquivado';
  check_status: CheckStatus; last_check_at: string | null;
}
export interface Api extends Base {
  name: string; base_url: string; auth_type: 'nenhuma' | 'bearer' | 'api_key' | 'oauth2' | 'basic';
  description: string; enabled: boolean;
}
export interface Endpoint extends Base { api_id: string; method: string; path: string; description: string }
export interface RequestLog extends Base {
  api_id: string; method: string; url: string; status: number | null; ok: boolean; duration_ms: number; error: string | null;
}
export interface Automation extends Base {
  name: string; description: string; trigger: 'manual' | 'webhook' | 'agendado';
  schedule: string; webhook_url: string; enabled: boolean;
}
export interface Execution extends Base {
  automation_id: string; automation_name: string; status: 'sucesso' | 'falha'; message: string; duration_ms: number;
}
export interface AiProvider extends Base { name: string; preset: string; base_url: string; secret_name: string; enabled: boolean }
export interface AiModel extends Base { provider_id: string; model_id: string; label: string; notes: string }
export interface ChatMessage { role: 'user' | 'assistant' | 'system'; content: string; at: string }
export interface Conversation extends Base {
  title: string; provider_id: string | null; model_id: string; messages: ChatMessage[]; updated_at: string;
}
export interface Activity extends Base { kind: string; message: string }
