export interface UserInfo {
  id: string;
  username: string;
  role: string;
}

export interface LoginResponse {
  access_token: string;
  token_type: string;
  user: UserInfo;
}

export interface Order {
  id: string;
  order_code: string;
  customer_name: string;
  customer_phone?: string;
  items?: OrderItem[];
  items_note?: string;
  items_summary?: string;
  current_step: number;
  current_step_name: string;
  total_steps: number;
  status: string;
  otp?: string;
  estimated_at?: string;
  created_at: string;
  updated_at?: string;
}

export interface OrderDetail extends Order {
  steps: string[];
  otp_required: boolean;
  status_log: StatusLogEntry[];
}

export interface StatusLogEntry {
  from_step: number;
  to_step: number;
  from_step_name: string;
  to_step_name: string;
  changed_by: string;
  changed_at: string;
}

export interface OrderListResponse {
  items: Order[];
  total: number;
  page: number;
  per_page: number;
}

export interface StepCount {
  step: string;
  count: number;
}

export interface OrderStats {
  steps: StepCount[];
  total_active: number;
  completed_today: number;
}

export interface OrderItem {
  type: string;
  qty: number;
}

export interface ShopInfo {
  id: string;
  name: string;
  phone?: string;
  address?: string;
  steps: string[];
  item_types: string[];
  otp_required: boolean;
  auto_archive_days: number;
  telegram_bot_username?: string;
}
