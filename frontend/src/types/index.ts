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

export interface OrderItem {
  type: string;
  qty: number;
  price?: number;
  discount?: number;
}

export interface Order {
  id: string;
  order_code: string;
  customer_name: string;
  customer_phone?: string;
  items?: OrderItem[];
  items_note?: string;
  items_summary?: string;
  subtotal: number;
  discount_type?: string;
  discount_value?: number;
  total: number;
  payment_status: string;
  payment_method?: string;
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
  revenue_today: number;
  currency: string;
}

export interface ItemType {
  name: string;
  price: number;
}

export interface ShopInfo {
  id: string;
  name: string;
  phone?: string;
  address?: string;
  steps: string[];
  item_types: ItemType[];
  currency: string;
  otp_required: boolean;
  auto_archive_days: number;
  telegram_bot_username?: string;
  features_enabled?: Record<string, boolean>;
}

export interface CustomerInfo {
  id: string;
  name: string;
  phone?: string;
  notes?: string;
  telegram_chat_id?: string;
  total_orders: number;
  first_order_at?: string;
  last_order_at?: string;
}

export interface AgentInfo {
  id: string;
  username: string;
  role: string;
  permissions: Record<string, boolean>;
  is_active: boolean;
  created_at: string;
}

export interface BroadcastInfo {
  id: string;
  message: string;
  audience_filter: Record<string, number>;
  total_recipients: number;
  sent_count: number;
  failed_count: number;
  status: string;
  created_at: string;
}
